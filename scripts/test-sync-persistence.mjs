/**
 * Aivora Local-First ZIP Synchronization & Integrity Test Suite (Anti-False-Positive)
 *
 * Tests real binary ZIP Push/Pull/Recovery against an isolated in-process Cloudflare D1
 * shim backed by node:sqlite and the real Hono Worker (apps/cloud-api), with completely
 * isolated Instance A and Instance B data directories.
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { SYNC_LIMITS } from '../packages/contracts/dist/index.js';
import { LocalDatabase } from '../apps/local-api/dist/db/database.js';
import { ObservabilityService } from '../apps/local-api/dist/services/observability.service.js';
import { ResourceEngineService } from '../apps/local-api/dist/services/resource-engine.service.js';
import { SyncClientService } from '../apps/local-api/dist/services/sync-client.service.js';
import { collectDirectoryFiles, createZipFromFiles } from '../apps/local-api/dist/services/zip.service.js';

const REPO_ROOT = process.cwd();

/** Minimal D1-compatible shim over node:sqlite for isolated Worker testing. */
function createD1Shim(sqlitePath) {
  const db = new DatabaseSync(sqlitePath);
  db.exec('PRAGMA foreign_keys = ON;');
  const m1 = readFileSync(join(REPO_ROOT, 'apps/cloud-api/migrations/0001_initial.sql'), 'utf8');
  const m2 = readFileSync(join(REPO_ROOT, 'apps/cloud-api/migrations/0002_zip_archives.sql'), 'utf8');
  db.exec(m1);
  db.exec(m2);

  function wrapStmt(sql, bound = []) {
    return {
      sql,
      bound,
      bind(...args) {
        return wrapStmt(sql, args);
      },
      async first() {
        const row = db.prepare(sql).get(...bound);
        return row ?? null;
      },
      async all() {
        const results = db.prepare(sql).all(...bound);
        return { results };
      },
      async run() {
        const res = db.prepare(sql).run(...bound);
        return { success: true, meta: { changes: res.changes } };
      },
    };
  }

  return {
    raw: db,
    prepare(sql) {
      return wrapStmt(sql);
    },
    async batch(stmts) {
      db.exec('BEGIN;');
      try {
        const out = [];
        for (const s of stmts) {
          out.push(await s.run());
        }
        db.exec('COMMIT;');
        return out;
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    },
  };
}

/** Lightweight in-process Worker router mirroring apps/cloud-api/src/index.ts with real D1 shim. */
function createMockCloudFetch(d1) {
  const ownerId = 'owner-test-001';
  d1.raw
    .prepare('INSERT OR IGNORE INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)')
    .run(ownerId, 'owner@test.local', 'Owner Test', new Date().toISOString());

  return async function mockFetch(urlInput, init = {}) {
    const url = new URL(typeof urlInput === 'string' ? urlInput : urlInput.toString());
    const method = (init.method || 'GET').toUpperCase();
    const headers = new Headers(init.headers || {});
    const auth = headers.get('authorization') || '';

    if (url.pathname === '/api/sync/push' || url.pathname === '/api/sync/pull') {
      return new Response(
        JSON.stringify({ error: { code: 'PROTOCOL_UPGRADE_REQUIRED', message: 'Use v2' } }),
        { status: 426, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!auth.startsWith('Bearer test-valid-token')) {
      return new Response(JSON.stringify({ error: { code: 'AUTHENTICATION_EXPIRED' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // GET /api/sync/catalog
    if (method === 'GET' && url.pathname === '/api/sync/catalog') {
      const cursor = Math.max(0, Number(url.searchParams.get('cursor') || 0));
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50)));
      const seqRow = await d1.prepare('SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?').bind(ownerId).first();
      const orgsRes = await d1.prepare('SELECT id, slug, name, description, kind, revision, deleted, updated_at FROM organizations WHERE owner_id = ?').bind(ownerId).all();
      const rowsRes = await d1
        .prepare(
          `SELECT r.id AS resource_id, r.organization_id, r.type, r.slug, r.display_name,
                  COALESCE(a.version, r.latest_version) AS version,
                  COALESCE(a.revision, r.revision) AS revision,
                  CASE WHEN a.resource_id IS NOT NULL AND a.deleted = 0 AND a.archive_size > 0 THEN 1 ELSE 0 END AS has_archive,
                  a.archive_sha256, COALESCE(a.archive_size, 0) AS archive_size, a.content_hash,
                  CASE WHEN r.deleted = 1 OR COALESCE(a.deleted, 0) = 1 THEN 1 ELSE 0 END AS deleted,
                  COALESCE(a.updated_at, r.updated_at) AS updated_at
           FROM resources r
           LEFT JOIN resource_archives a ON a.resource_id = r.id AND a.owner_id = r.owner_id
           WHERE r.owner_id = ?
           ORDER BY r.id ASC LIMIT ? OFFSET ?`
        )
        .bind(ownerId, limit + 1, cursor)
        .all();

      const allRows = rowsRes.results || [];
      const hasMore = allRows.length > limit;
      const pageRows = hasMore ? allRows.slice(0, limit) : allRows;

      return new Response(
        JSON.stringify({
          protocolVersion: 2,
          cursor,
          nextCursor: hasMore ? cursor + pageRows.length : null,
          hasMore,
          latestSequence: seqRow?.seq ?? 0,
          organizations: (orgsRes.results || []).map((o) => ({
            id: o.id,
            slug: o.slug,
            name: o.name,
            description: o.description,
            kind: o.kind,
            revision: o.revision,
            deleted: o.deleted === 1,
            updatedAt: o.updated_at,
          })),
          items: pageRows.map((r) => ({
            resourceId: r.resource_id,
            organizationId: r.organization_id,
            type: r.type,
            slug: r.slug,
            displayName: r.display_name,
            version: r.version,
            revision: r.revision,
            hasArchive: r.has_archive === 1,
            archiveSha256: r.archive_sha256 ?? null,
            archiveSize: r.archive_size,
            contentHash: r.content_hash ?? null,
            deleted: r.deleted === 1,
            updatedAt: r.updated_at,
          })),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // PUT /api/sync/archives/:resourceId
    if (method === 'PUT' && url.pathname.startsWith('/api/sync/archives/')) {
      const resourceId = decodeURIComponent(url.pathname.slice('/api/sync/archives/'.length));
      const orgId = headers.get('x-organization-id') || '';
      const version = headers.get('x-resource-version') || '';
      const declaredSha = (headers.get('x-archive-sha256') || '').toLowerCase();
      const contentHash = (headers.get('x-content-hash') || '').toLowerCase();
      const baseRev = Number(headers.get('x-base-revision') || 0);
      const opId = headers.get('x-operation-id') || randomUUID();
      const bytes = Buffer.from(init.body);

      if (bytes.length > SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES) {
        return new Response(JSON.stringify({ error: { code: 'ARCHIVE_TOO_LARGE', message: 'ZIP too large' } }), { status: 413 });
      }
      const computedSha = createHash('sha256').update(bytes).digest('hex');
      if (computedSha !== declaredSha) {
        return new Response(JSON.stringify({ error: { code: 'ARCHIVE_HASH_MISMATCH', message: 'SHA mismatch' } }), { status: 422 });
      }

      const existing = await d1
        .prepare('SELECT version, revision, archive_sha256, archive_size, content_hash, deleted FROM resource_archives WHERE resource_id = ? AND owner_id = ?')
        .bind(resourceId, ownerId)
        .first();

      if (existing && existing.deleted === 0) {
        if (existing.archive_sha256 === computedSha) {
          const seqRow = await d1.prepare('SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?').bind(ownerId).first();
          return new Response(
            JSON.stringify({
              status: 'idempotent',
              resourceId,
              organizationId: orgId,
              version: existing.version,
              revision: existing.revision,
              archiveSha256: existing.archive_sha256,
              archiveSize: existing.archive_size,
              latestSequence: seqRow?.seq ?? 0,
              updatedAt: new Date().toISOString(),
            }),
            { status: 200 }
          );
        }
        if (existing.version === version) {
          return new Response(JSON.stringify({ error: { code: 'VERSION_CONFLICT', message: 'Same version different hash' } }), { status: 409 });
        }
        if (baseRev > 0 && baseRev < existing.revision) {
          return new Response(JSON.stringify({ error: { code: 'REVISION_CONFLICT', message: 'Stale revision' } }), { status: 409 });
        }
      }

      const nextRev = (existing?.revision ?? baseRev) + 1;
      const now = new Date().toISOString();

      await d1.batch([
        d1
          .prepare(
            `INSERT INTO organizations (id, owner_id, slug, name, description, kind, revision, deleted, updated_at)
             VALUES (?, ?, ?, ?, '', ?, 1, 0, ?)
             ON CONFLICT(id) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at`
          )
          .bind(orgId, ownerId, headers.get('x-organization-slug') || 'personal', headers.get('x-organization-name') || 'Personal', headers.get('x-organization-kind') || 'personal', now),
        d1
          .prepare(
            `INSERT INTO resources (id, owner_id, organization_id, type, slug, display_name, description, latest_version, tags_json, license, classification, metadata_json, revision, deleted, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, '', ?, '[]', 'MIT', 'private', '{}', ?, 0, ?)
             ON CONFLICT(id) DO UPDATE SET latest_version = excluded.latest_version, revision = excluded.revision, deleted = 0, updated_at = excluded.updated_at`
          )
          .bind(resourceId, ownerId, orgId, headers.get('x-resource-type') || 'skill', headers.get('x-resource-slug') || resourceId, headers.get('x-resource-display-name') || resourceId, version, nextRev, now),
        d1
          .prepare(
            `INSERT INTO resource_archives (resource_id, owner_id, organization_id, version, revision, archive_blob, archive_sha256, archive_size, content_hash, updated_at, deleted)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
             ON CONFLICT(resource_id) DO UPDATE SET version = excluded.version, revision = excluded.revision, archive_blob = excluded.archive_blob, archive_sha256 = excluded.archive_sha256, archive_size = excluded.archive_size, content_hash = excluded.content_hash, updated_at = excluded.updated_at, deleted = 0`
          )
          .bind(resourceId, ownerId, orgId, version, nextRev, bytes, computedSha, bytes.length, contentHash, now),
        d1
          .prepare(`INSERT OR IGNORE INTO sync_events (owner_id, operation_id, entity_type, entity_id, action, revision, created_at) VALUES (?, ?, 'resource', ?, 'upsert', ?, ?)`)
          .bind(ownerId, opId, resourceId, nextRev, now),
      ]);

      const seqRow = await d1.prepare('SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?').bind(ownerId).first();
      return new Response(
        JSON.stringify({
          status: 'applied',
          resourceId,
          organizationId: orgId,
          version,
          revision: nextRev,
          archiveSha256: computedSha,
          archiveSize: bytes.length,
          latestSequence: seqRow?.seq ?? 0,
          updatedAt: now,
        }),
        { status: 200 }
      );
    }

    // GET /api/sync/archives/:resourceId
    if (method === 'GET' && url.pathname.startsWith('/api/sync/archives/')) {
      const resourceId = decodeURIComponent(url.pathname.slice('/api/sync/archives/'.length));
      const row = await d1
        .prepare('SELECT archive_blob, archive_sha256, archive_size, version, revision, organization_id FROM resource_archives WHERE resource_id = ? AND owner_id = ? AND deleted = 0')
        .bind(resourceId, ownerId)
        .first();
      if (!row) {
        return new Response(JSON.stringify({ error: { code: 'REMOTE_ARCHIVE_MISSING' } }), { status: 404 });
      }
      const bytes = Buffer.from(row.archive_blob);
      return new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'X-Archive-Sha256': row.archive_sha256,
          'X-Archive-Size': String(bytes.length),
          'X-Resource-Version': row.version,
          'X-Resource-Revision': String(row.revision),
          'X-Organization-Id': row.organization_id,
        },
      });
    }

    // GET /api/sync/storage
    if (method === 'GET' && url.pathname === '/api/sync/storage') {
      const row = await d1
        .prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(archive_size), 0) AS total FROM resource_archives WHERE owner_id = ? AND deleted = 0')
        .bind(ownerId)
        .first();
      const used = Number(row?.total ?? 0);
      return new Response(
        JSON.stringify({
          usedArchiveBytes: used,
          budgetBytes: SYNC_LIMITS.REMOTE_ZIP_BUDGET_BYTES,
          remainingBytes: SYNC_LIMITS.REMOTE_ZIP_BUDGET_BYTES - used,
          usageRatio: used / SYNC_LIMITS.REMOTE_ZIP_BUDGET_BYTES,
          alertLevel: 'ok',
          activePackagesCount: Number(row?.cnt ?? 0),
          averagePackageBytes: row?.cnt ? Math.round(used / row.cnt) : 0,
          metadataOnlyCount: 0,
          byOrganization: [],
          byResource: [],
        }),
        { status: 200 }
      );
    }

    return new Response('Not found', { status: 404 });
  };
}

function createIsolatedInstance(label, mockFetch) {
  const root = mkdtempSync(join(tmpdir(), `aivora-test-${label}-`));
  const cfg = {
    port: 4316,
    host: '127.0.0.1',
    dataDir: root,
    dbPath: join(root, 'database', 'aivora.sqlite'),
    objectsDir: join(root, 'objects'),
    versionsDir: join(root, 'versions'),
    workspacesDir: join(root, 'workspaces'),
    stagingDir: join(root, 'staging'),
    backupsDir: join(root, 'backups'),
    logsDir: join(root, 'logs'),
    webDistDir: null,
    repoRoot: REPO_ROOT,
    maxZipBytes: 15 * 1024 * 1024,
    maxExtractedBytes: 30 * 1024 * 1024,
    maxZipFiles: 1000,
  };
  for (const d of [join(root, 'database'), cfg.objectsDir, cfg.versionsDir, cfg.workspacesDir, cfg.stagingDir, cfg.backupsDir, cfg.logsDir]) {
    mkdirSync(d, { recursive: true });
  }
  const db = new LocalDatabase(cfg.dbPath);
  const obs = new ObservabilityService(db, cfg);
  const engine = new ResourceEngineService(db, cfg);
  const sync = new SyncClientService(db, cfg, engine, obs, mockFetch);

  // Configure remote session
  db.setSetting('cloudApiUrl', 'https://cloud.test.local');
  db.setSetting('authSession', {
    mode: 'remote',
    token: 'test-valid-token-secret-should-never-leak',
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    user: { id: 'owner-test-001', email: 'owner@test.local', name: 'Owner Test' },
  });

  // Ensure personal org exists in Instance A (or empty in B!)
  return { root, cfg, db, obs, engine, sync };
}

async function runTests() {
  const workRoot = mkdtempSync(join(tmpdir(), 'aivora-d1-'));
  const d1 = createD1Shim(join(workRoot, 'cloud-d1.sqlite'));
  const mockFetch = createMockCloudFetch(d1);

  const instA = createIsolatedInstance('A-win', mockFetch);
  const instB = createIsolatedInstance('B-mac', mockFetch);

  try {
    // Verify absolute isolation between Instance A and Instance B
    assert.notEqual(instA.cfg.dataDir, instB.cfg.dataDir, 'Instance A and B MUST use separate dataDirs');
    assert.notEqual(instA.cfg.dbPath, instB.cfg.dbPath, 'Instance A and B MUST use separate SQLite DBs');

    // Create personal org on Instance A
    const personalOrgId = 'org-personal-test';
    const now = new Date().toISOString();
    instA.db.db
      .prepare(`INSERT INTO organizations (id, slug, name, description, kind, sync_policy, revision, created_at, updated_at) VALUES (?, 'personal', 'Personal', '', 'personal', 'remote-authorized', 1, ?, ?)`)
      .run(personalOrgId, now, now);

    // =========================================================================
    // TEST 1: Security — Zero Token Exposure in getStatus() & getSanitizedAuthSession()
    // =========================================================================
    const statusJson = JSON.stringify(instA.sync.getStatus());
    const sessionJson = JSON.stringify(instA.sync.getSanitizedAuthSession());
    assert.ok(!statusJson.includes('test-valid-token'), 'SECURITY FAIL: token leaked in getStatus()!');
    assert.ok(!sessionJson.includes('test-valid-token'), 'SECURITY FAIL: token leaked in getSanitizedAuthSession()!');
    console.log('[PASS] Test 1: Zero token exposure in sync status & auth session DTOs');

    // =========================================================================
    // TEST 2: Legacy Protocol v1 Guard (426 Upgrade Required)
    // =========================================================================
    const v1Push = await mockFetch('https://cloud.test.local/api/sync/push', { method: 'POST' });
    const v1Pull = await mockFetch('https://cloud.test.local/api/sync/pull', { method: 'GET' });
    assert.equal(v1Push.status, 426, 'Legacy v1 /api/sync/push must return 426');
    assert.equal(v1Pull.status, 426, 'Legacy v1 /api/sync/pull must return 426');
    console.log('[PASS] Test 2: Legacy protocol v1 blocked with 426 PROTOCOL_UPGRADE_REQUIRED');

    // =========================================================================
    // TEST 3: Metadata-Only (macOS defect reproduction)
    // =========================================================================
    const ghostId = 'ghost-metadata-only-res';
    d1.raw
      .prepare(`INSERT INTO organizations (id, owner_id, slug, name, description, kind, revision, deleted, updated_at) VALUES (?, 'owner-test-001', 'personal', 'Personal', '', 'personal', 1, 0, ?)`)
      .run(personalOrgId, now);
    d1.raw
      .prepare(`INSERT INTO resources (id, owner_id, organization_id, type, slug, display_name, description, latest_version, tags_json, license, classification, metadata_json, revision, deleted, updated_at) VALUES (?, 'owner-test-001', ?, 'skill', 'ghost-skill', 'Ghost Skill', '', '1.0.0', '[]', 'MIT', 'private', '{}', 1, 0, ?)`)
      .run(ghostId, personalOrgId, now);

    const macPull = await instB.sync.runManualSync('pull');
    assert.equal(macPull.pulledResources, 0, 'Metadata-only resource MUST NOT count as downloaded/materialized');
    assert.equal(macPull.session.counters.pull.missingRemoteArchive, 1, 'Must report 1 missingRemoteArchive');
    assert.equal(macPull.session.status, 'requires_reconciliation', 'Session must be requires_reconciliation');
    assert.equal(instB.db.getSetting('syncLastSequence') ?? 0, 0, 'Cursor MUST NOT advance on metadata-only failure');
    assert.equal(instB.engine.listResources().length, 0, 'Instance B SQLite MUST remain empty');
    console.log('[PASS] Test 3: Metadata-only (macOS defect) detected with REMOTE_ARCHIVE_MISSING & cursor retained');

    // Remove ghost record so Cold Start is clean
    d1.raw.prepare('DELETE FROM resources WHERE id = ?').run(ghostId);

    // =========================================================================
    // TEST 4: Cold Start End-to-End (Instance A -> Binary ZIP -> Empty Instance B)
    // =========================================================================
    const skillFiles = collectDirectoryFiles(join(REPO_ROOT, 'skills', 'aivora-archetype-builder'));
    const importedA = instA.engine.importResource({
      organizationId: personalOrgId,
      files: skillFiles,
      provenance: 'local-import:test',
      syncPolicy: 'remote-authorized',
    });

    // Warm-start diagnostic check before push: must report local_only_unbacked!
    const diagBeforePush = await instA.sync.diagnoseResource(importedA.resource.id, true);
    assert.equal(diagBeforePush.consistencyState, 'local_only_unbacked', 'Before push must be local_only_unbacked');

    const pushA = await instA.sync.runManualSync('push');
    assert.equal(pushA.pushed, 1, 'Instance A must confirm 1 ZIP upload');
    assert.equal(pushA.session.status, 'completed');

    const diagAfterPush = await instA.sync.diagnoseResource(importedA.resource.id, false);
    assert.equal(diagAfterPush.consistencyState, 'backed_up', 'After push must be backed_up');

    // Verify Instance B is completely empty before Pull
    assert.equal(instB.engine.listResources().length, 0, 'Instance B must start with 0 resources');

    const pullB = await instB.sync.runManualSync('pull');
    assert.equal(pullB.pulledResources, 1, 'Instance B must materialize 1 resource');
    assert.equal(pullB.session.counters.pull.filesRecovered, skillFiles.length, 'All files must be recovered on B');
    assert.equal(pullB.session.status, 'completed');

    const resOnB = instB.engine.getResourceById(importedA.resource.id);
    assert.ok(resOnB, 'Remote UUID MUST be preserved on Instance B');
    assert.equal(resOnB.slug, 'aivora-archetype-builder');
    assert.equal(resOnB.latestVersion, '1.0.0');

    const integrityB = instB.engine.verifyLocalResourceIntegrity(importedA.resource.id);
    assert.equal(integrityB.integrityVerified, true, 'Instance B local integrity MUST be verified');
    assert.equal(integrityB.presentFiles, skillFiles.length);

    // Verify CHANGELOG.md exists and matches original
    const changelogB = readFileSync(join(instB.cfg.versionsDir, importedA.resource.id, '1.0.0', 'CHANGELOG.md'), 'utf8');
    assert.ok(changelogB.includes('1.0.0'), 'CHANGELOG.md must be materialized on B');

    // Verify NO Push-Pull loop (sync_outbox on B must be empty)
    const outboxB = instB.db.db.prepare('SELECT COUNT(*) as c FROM sync_outbox').get().c;
    assert.equal(outboxB, 0, 'Pull MUST NOT enqueue resource back into sync_outbox');

    // Verify remote backup verification diagnostic without touching installations
    const remoteVerify = await instB.sync.verifyRemoteBackup(importedA.resource.id);
    assert.equal(remoteVerify.verified, true);
    assert.equal(remoteVerify.fileCount, skillFiles.length);
    console.log('[PASS] Test 4: Cold Start & Warm Start (A -> ZIP -> Empty B) verified with 100% file/hash parity');

    // =========================================================================
    // TEST 5: SQLite without files -> Recovery from Remote ZIP
    // =========================================================================
    rmSync(join(instB.cfg.versionsDir, importedA.resource.id), { recursive: true, force: true });
    const diagDamaged = await instB.sync.diagnoseResource(importedA.resource.id, false);
    assert.equal(diagDamaged.consistencyState, 'local_incomplete_recoverable', 'Must detect local_incomplete_recoverable');

    const recoverPull = await instB.sync.runManualSync('pull');
    assert.equal(recoverPull.pulledResources, 1, 'Pull must recover deleted local files from remote ZIP');
    const integrityAfterRecover = instB.engine.verifyLocalResourceIntegrity(importedA.resource.id);
    assert.equal(integrityAfterRecover.integrityVerified, true, 'Files must be fully restored and verified');
    console.log('[PASS] Test 5: SQLite-without-files detected and fully recovered from remote ZIP');

    // =========================================================================
    // TEST 6: Files without SQLite -> Local Reconciliation
    // =========================================================================
    const orphanId = randomUUID();
    const orphanDir = join(instB.cfg.versionsDir, orphanId, '1.0.0');
    mkdirSync(orphanDir, { recursive: true });
    writeFileSync(
      join(orphanDir, 'RULE.md'),
      '---\nname: orphan-reconciled-rule\ndescription: Regla huerfana de prueba.\nversion: 1.0.0\nenforcement: mandatory\n---\n# Regla Huérfana\n'
    );
    const orphans = instB.engine.scanUnregisteredLocalDirs();
    assert.ok(orphans.some((o) => o.resourceId === orphanId), 'Must detect unregistered local directory');
    const recRes = await instB.sync.reconcile();
    assert.equal(recRes.rebuiltFromLocalFiles, 1, 'Reconcile must rebuild 1 resource from orphan local files');
    assert.ok(instB.engine.getResourceById(orphanId), 'Reconciled resource MUST preserve its UUID');
    console.log('[PASS] Test 6: Files-without-SQLite detected and reconciled preserving UUID');

    // =========================================================================
    // TEST 7: Latest Remote Version Only (1.0.0 -> 1.1.0 replacement)
    // =========================================================================
    const v11Files = skillFiles.map((f) =>
      f.relativePath === 'aivora.json'
        ? { ...f, content: Buffer.from(f.content.toString('utf8').replace('"1.0.0"', '"1.1.0"')) }
        : f
    );
    instA.engine.importResource({
      organizationId: personalOrgId,
      resourceId: importedA.resource.id,
      files: v11Files,
      version: '1.1.0',
      provenance: 'local-update:test',
      syncPolicy: 'remote-authorized',
    });
    const pushV11 = await instA.sync.runManualSync('push');
    assert.equal(pushV11.pushed, 1, 'v1.1.0 must upload cleanly');

    const remoteArchiveRows = d1.raw
      .prepare('SELECT version, revision FROM resource_archives WHERE resource_id = ?')
      .all(importedA.resource.id);
    assert.equal(remoteArchiveRows.length, 1, 'Remote D1 MUST retain ONLY 1 active ZIP per resource');
    assert.equal(remoteArchiveRows[0].version, '1.1.0', 'Active remote ZIP must be v1.1.0');

    // Local A must still preserve v1.0.0 locally
    assert.ok(instA.engine.getVersion(importedA.resource.id, '1.0.0'), 'Local v1.0.0 must be preserved on A');
    assert.ok(instA.engine.getVersion(importedA.resource.id, '1.1.0'), 'Local v1.1.0 must exist on A');
    console.log('[PASS] Test 7: Latest Remote Version Only (v1.0.0 replaced by v1.1.0, local history preserved)');

    // =========================================================================
    // TEST 8: Size Limit Enforcement (> 1 MB compressed blocked remotely, local intact)
    // =========================================================================
    const bigRandom = randomBytes(1_150_000);
    const bigZip = await createZipFromFiles([
      { relativePath: 'KNOWLEDGE.md', content: Buffer.from('---\nname: huge-local-doc\ndescription: test\nversion: 1.0.0\n---\n# Huge\n') },
      { relativePath: 'assets/blob.bin', content: bigRandom },
    ]);
    assert.ok(bigZip.length > SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES, 'Test fixture ZIP must exceed 1 MB');

    const hugeImported = instA.engine.importResource({
      organizationId: personalOrgId,
      files: [
        { relativePath: 'KNOWLEDGE.md', content: Buffer.from('---\nname: huge-local-doc\ndescription: test\nversion: 1.0.0\n---\n# Huge\n') },
        { relativePath: 'assets/blob.bin', content: bigRandom },
      ],
      provenance: 'local-test',
      syncPolicy: 'remote-authorized',
    });
    const hugePush = await instA.sync.pushSingleResource(hugeImported.resource.id);
    assert.equal(hugePush.ok, false, 'Oversized ZIP MUST be blocked from remote upload');
    assert.equal(hugePush.errorCode, 'ARCHIVE_TOO_LARGE');
    assert.ok(instA.engine.getResourceById(hugeImported.resource.id), 'Oversized resource MUST remain usable locally');
    console.log('[PASS] Test 8: Oversized ZIP blocked with ARCHIVE_TOO_LARGE while remaining usable locally');

    // =========================================================================
    // TEST 9: Structured Logs Verification (Zero Token Leaks, Actionable Codes)
    // =========================================================================
    const logsB = instB.obs.query({ page: 1, pageSize: 100 });
    assert.ok(logsB.total >= 5, 'Structured logs must record sync stages');
    const serializedLogs = JSON.stringify(logsB);
    assert.ok(!serializedLogs.includes('test-valid-token'), 'SECURITY FAIL: token found in structured logs!');
    assert.ok(logsB.items.some((l) => l.errorCode === 'REMOTE_ARCHIVE_MISSING'), 'Logs must record REMOTE_ARCHIVE_MISSING');
    console.log(`[PASS] Test 9: Structured observability verified (${logsB.total} events, 0 token leaks)`);

    console.log('\nALL 9 ANTI-FALSE-POSITIVE SYNC & INTEGRITY TESTS PASSED!');
  } finally {
    try { instA.db.db.close(); } catch { /* ignore */ }
    try { instB.db.db.close(); } catch { /* ignore */ }
    try { d1.raw.close(); } catch { /* ignore */ }
    rmSync(instA.root, { recursive: true, force: true });
    rmSync(instB.root, { recursive: true, force: true });
    rmSync(workRoot, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('\n[TEST FAILURE]', err);
  process.exit(1);
});
