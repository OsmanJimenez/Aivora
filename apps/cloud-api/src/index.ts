import { Hono } from 'hono';
import { z } from 'zod';
import {
  AIVORA_APP_VERSION,
  AIVORA_SYNC_PROTOCOL_VERSION,
  SYNC_LIMITS,
  type RemoteArchiveUploadResponse,
  type RemoteCatalogEntry,
  type RemoteCatalogResponse,
  type RemoteOrganizationSummary,
  type RemoteStorageOverview,
} from '@aivora/contracts';
import { verifyIdentraAccessToken, type CloudEnv } from './auth.js';

type Variables = {
  user: { id: string; email: string; name: string };
  correlationId: string;
};

const app = new Hono<{ Bindings: CloudEnv; Variables: Variables }>();

async function sha256Hex(data: ArrayBuffer | Uint8Array): Promise<string> {
  const bytes = data instanceof Uint8Array ? new Uint8Array(data) : new Uint8Array(data);
  const digest = await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isZipMagic(bytes: Uint8Array): boolean {
  // Standard ZIP local file header (PK\x03\x04) or empty archive (PK\x05\x06)
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

// Correlation ID + Dynamic CORS
app.use('/api/*', async (c, next) => {
  const correlationId = (c.req.header('x-correlation-id') || crypto.randomUUID()).slice(0, 80);
  c.set('correlationId', correlationId);
  c.header('X-Correlation-Id', correlationId);

  const origin = c.req.header('origin');
  const allowed = (c.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (origin && allowed.includes(origin)) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    c.header(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, X-Correlation-Id, X-Aivora-Sync-Protocol, X-Organization-Id, X-Organization-Slug, X-Organization-Name, X-Organization-Kind, X-Resource-Type, X-Resource-Slug, X-Resource-Display-Name, X-Resource-Version, X-Base-Revision, X-Archive-Sha256, X-Content-Hash, X-Device-Id, X-Device-Name, X-Operation-Id'
    );
    c.header('Access-Control-Max-Age', '86400');
    c.header('Vary', 'Origin');
  }
  if (c.req.method === 'OPTIONS') return c.body(null, 204);
  await next();
});

// Public endpoints
app.get('/api/health', (c) =>
  c.json({
    ok: true,
    service: 'aivora-cloud-api',
    syncProtocolVersion: AIVORA_SYNC_PROTOCOL_VERSION,
  })
);

app.get('/api/version', (c) =>
  c.json({
    apiVersion: AIVORA_APP_VERSION,
    syncProtocolVersion: AIVORA_SYNC_PROTOCOL_VERSION,
    remoteSchemaVersion: 2,
    minimumCompatibleAppVersion: '1.1.0',
    limits: SYNC_LIMITS,
    serverTime: new Date().toISOString(),
  })
);

// Auth middleware (Ed25519 JWKS via Identra)
app.use('/api/*', async (c, next) => {
  const path = c.req.path;
  if (path === '/api/health' || path === '/api/version') {
    return next();
  }

  const authHeader = c.req.header('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return c.json({ error: { code: 'AUTHENTICATION_EXPIRED', message: 'Token requerido.' } }, 401);
  }

  const issuer = (c.env.IDENTRA_ISSUER || '').trim();
  const jwksUrl = (c.env.IDENTRA_JWKS_URL || '').trim();
  const audience = (c.env.IDENTRA_AUDIENCE || '').trim();
  if (!issuer || !jwksUrl || !audience) {
    return c.json(
      { error: { code: 'SERVER_MISCONFIGURED', message: 'Falta configuración pública de Identra.' } },
      500
    );
  }

  const claims = await verifyIdentraAccessToken(match[1], { issuer, jwksUrl, audience });
  if (!claims) {
    return c.json(
      { error: { code: 'AUTHENTICATION_EXPIRED', message: 'Sesión inválida o expirada.' } },
      401
    );
  }

  const ownerEmail = (c.env.OWNER_EMAIL || `${claims.sub}@identra.local`).trim().toLowerCase();
  let user = await c.env.DB.prepare('SELECT id, email, name FROM users WHERE email = ?')
    .bind(ownerEmail)
    .first<{ id: string; email: string; name: string }>();

  if (!user) {
    const id = crypto.randomUUID();
    const name = ownerEmail.split('@')[0] || 'Propietario';
    await c.env.DB.prepare('INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)')
      .bind(id, ownerEmail, name, new Date().toISOString())
      .run();
    user = { id, email: ownerEmail, name };
  }

  c.set('user', user);
  await next();
});

// Guard legacy protocol v1 metadata-only endpoints so outdated clients cannot corrupt ZIP storage
app.post('/api/sync/push', (c) =>
  c.json(
    {
      error: {
        code: 'PROTOCOL_UPGRADE_REQUIRED',
        message:
          'El protocolo de sincronización v1 (solo metadatos) fue deshabilitado para proteger la integridad de los respaldos ZIP. Actualiza tu runtime local de Aivora a v1.1.0+ (protocolo v2).',
        minimumProtocolVersion: AIVORA_SYNC_PROTOCOL_VERSION,
      },
    },
    426
  )
);

app.get('/api/sync/pull', (c) =>
  c.json(
    {
      error: {
        code: 'PROTOCOL_UPGRADE_REQUIRED',
        message:
          'El endpoint /api/sync/pull v1 fue reemplazado por /api/sync/catalog y /api/sync/archives/:resourceId (protocolo v2). Actualiza tu runtime local de Aivora.',
        minimumProtocolVersion: AIVORA_SYNC_PROTOCOL_VERSION,
      },
    },
    426
  )
);

const orgUpsertSchema = z.object({
  id: z.string().min(1).max(120),
  slug: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  description: z.string().max(500).default(''),
  kind: z.enum(['personal', 'enterprise', 'global-library']).default('personal'),
  action: z.enum(['upsert', 'delete']).default('upsert'),
  baseRevision: z.number().int().min(0).default(0),
  operationId: z.string().min(1).max(120),
});

// Minimal organization sync (for empty organizations without resources yet)
app.post('/api/sync/organizations', async (c) => {
  const user = c.get('user');
  const parsed = orgUpsertSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: { code: 'RESOURCE_VALIDATION_FAILED', message: 'Organización inválida.' } }, 400);
  }

  const d = parsed.data;
  const now = new Date().toISOString();
  const dup = await c.env.DB.prepare('SELECT sequence FROM sync_events WHERE operation_id = ?')
    .bind(d.operationId)
    .first<{ sequence: number }>();

  if (dup) {
    return c.json({ status: 'duplicate', id: d.id, latestSequence: dup.sequence });
  }

  const existing = await c.env.DB.prepare(
    'SELECT revision FROM organizations WHERE id = ? AND owner_id = ?'
  )
    .bind(d.id, user.id)
    .first<{ revision: number }>();

  const nextRev = (existing?.revision ?? d.baseRevision) + 1;

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO organizations (id, owner_id, slug, name, description, kind, revision, deleted, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         slug = excluded.slug, name = excluded.name, description = excluded.description,
         kind = excluded.kind, revision = excluded.revision, deleted = excluded.deleted, updated_at = excluded.updated_at`
    ).bind(d.id, user.id, d.slug, d.name, d.description, d.kind, nextRev, d.action === 'delete' ? 1 : 0, now),
    c.env.DB.prepare(
      `INSERT INTO sync_events (owner_id, operation_id, entity_type, entity_id, action, revision, created_at)
       VALUES (?, ?, 'organization', ?, ?, ?, ?)`
    ).bind(user.id, d.operationId, d.id, d.action, nextRev, now),
  ]);

  const seqRow = await c.env.DB.prepare(
    'SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?'
  )
    .bind(user.id)
    .first<{ seq: number }>();

  return c.json({ status: 'applied', id: d.id, revision: nextRev, latestSequence: seqRow?.seq ?? 0 });
});

// Paginated minimal catalog of active remote packages & metadata-only legacy records
app.get('/api/sync/catalog', async (c) => {
  const user = c.get('user');
  const cursor = Math.max(0, Number(c.req.query('cursor') || 0));
  const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') || 50)));

  const seqRow = await c.env.DB.prepare(
    'SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?'
  )
    .bind(user.id)
    .first<{ seq: number }>();

  const orgsRes = await c.env.DB.prepare(
    'SELECT id, slug, name, description, kind, revision, deleted, updated_at FROM organizations WHERE owner_id = ? ORDER BY updated_at ASC'
  )
    .bind(user.id)
    .all<Record<string, unknown>>();

  const organizations: RemoteOrganizationSummary[] = (orgsRes.results ?? []).map((r) => ({
    id: String(r['id']),
    slug: String(r['slug']),
    name: String(r['name']),
    description: String(r['description'] ?? ''),
    kind: (String(r['kind'] ?? 'personal') as RemoteOrganizationSummary['kind']),
    revision: Number(r['revision'] ?? 1),
    deleted: Number(r['deleted'] ?? 0) === 1,
    updatedAt: String(r['updated_at']),
  }));

  // Fetch limit + 1 to compute real hasMore pagination
  const rowsRes = await c.env.DB.prepare(
    `SELECT
       r.id AS resource_id,
       r.organization_id,
       r.type,
       r.slug,
       r.display_name,
       COALESCE(a.version, r.latest_version) AS version,
       COALESCE(a.revision, r.revision) AS revision,
       CASE WHEN a.resource_id IS NOT NULL AND a.deleted = 0 AND a.archive_size > 0 THEN 1 ELSE 0 END AS has_archive,
       a.archive_sha256,
       COALESCE(a.archive_size, 0) AS archive_size,
       a.content_hash,
       CASE WHEN r.deleted = 1 OR COALESCE(a.deleted, 0) = 1 THEN 1 ELSE 0 END AS deleted,
       COALESCE(a.updated_at, r.updated_at) AS updated_at
     FROM resources r
     LEFT JOIN resource_archives a ON a.resource_id = r.id AND a.owner_id = r.owner_id
     WHERE r.owner_id = ?
     ORDER BY r.id ASC
     LIMIT ? OFFSET ?`
  )
    .bind(user.id, limit + 1, cursor)
    .all<Record<string, unknown>>();

  const allRows = rowsRes.results ?? [];
  const hasMore = allRows.length > limit;
  const pageRows = hasMore ? allRows.slice(0, limit) : allRows;

  const items: RemoteCatalogEntry[] = pageRows.map((r) => ({
    resourceId: String(r['resource_id']),
    organizationId: String(r['organization_id']),
    type: String(r['type'] ?? 'skill') as RemoteCatalogEntry['type'],
    slug: String(r['slug']),
    displayName: String(r['display_name'] ?? r['slug']),
    version: String(r['version']),
    revision: Number(r['revision'] ?? 1),
    hasArchive: Number(r['has_archive'] ?? 0) === 1,
    archiveSha256: r['archive_sha256'] ? String(r['archive_sha256']) : null,
    archiveSize: Number(r['archive_size'] ?? 0),
    contentHash: r['content_hash'] ? String(r['content_hash']) : null,
    deleted: Number(r['deleted'] ?? 0) === 1,
    updatedAt: String(r['updated_at']),
  }));

  const payload: RemoteCatalogResponse = {
    protocolVersion: AIVORA_SYNC_PROTOCOL_VERSION,
    cursor,
    nextCursor: hasMore ? cursor + pageRows.length : null,
    hasMore,
    latestSequence: seqRow?.seq ?? 0,
    organizations,
    items,
  };

  return c.json(payload);
});

// Binary ZIP upload — Latest Remote Version Only, atomic replacement, zero remote decompression
app.put('/api/sync/archives/:resourceId', async (c) => {
  const user = c.get('user');
  const resourceId = c.req.param('resourceId').trim();
  const organizationId = (c.req.header('x-organization-id') || '').trim();
  const orgSlug = (c.req.header('x-organization-slug') || 'personal').trim();
  const orgName = (c.req.header('x-organization-name') || 'Personal').trim();
  const orgKind = (c.req.header('x-organization-kind') || 'personal').trim();
  const resourceType = (c.req.header('x-resource-type') || 'skill').trim();
  const resourceSlug = (c.req.header('x-resource-slug') || resourceId).trim();
  const displayName = (c.req.header('x-resource-display-name') || resourceSlug).trim();
  const version = (c.req.header('x-resource-version') || '').trim();
  const declaredSha256 = (c.req.header('x-archive-sha256') || '').trim().toLowerCase();
  const contentHash = (c.req.header('x-content-hash') || '').trim().toLowerCase();
  const baseRevision = Math.max(0, Number(c.req.header('x-base-revision') || 0));
  const operationId = (c.req.header('x-operation-id') || crypto.randomUUID()).trim();
  const deviceId = (c.req.header('x-device-id') || 'unknown-device').trim();
  const deviceName = (c.req.header('x-device-name') || 'device').trim();

  if (!resourceId || !organizationId || !version || !declaredSha256) {
    return c.json(
      {
        error: {
          code: 'RESOURCE_VALIDATION_FAILED',
          message:
            'Faltan encabezados obligatorios (X-Organization-Id, X-Resource-Version, X-Archive-Sha256).',
        },
      },
      400
    );
  }

  // Read exact binary body — never trust Content-Length alone
  const rawBuf = await c.req.arrayBuffer();
  const bytes = new Uint8Array(rawBuf);

  if (bytes.byteLength === 0) {
    return c.json(
      { error: { code: 'REMOTE_ARCHIVE_CORRUPTED', message: 'El paquete ZIP está vacío.' } },
      400
    );
  }

  if (bytes.byteLength > SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES) {
    return c.json(
      {
        error: {
          code: 'ARCHIVE_TOO_LARGE',
          message: `El paquete ZIP (${bytes.byteLength} bytes) excede el límite remoto de ${SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES} bytes.`,
          maxBytes: SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES,
          actualBytes: bytes.byteLength,
        },
      },
      413
    );
  }

  if (!isZipMagic(bytes)) {
    return c.json(
      {
        error: {
          code: 'REMOTE_ARCHIVE_CORRUPTED',
          message: 'El cuerpo binario no corresponde a un archivo ZIP válido.',
        },
      },
      400
    );
  }

  const computedSha256 = await sha256Hex(bytes);
  if (computedSha256 !== declaredSha256) {
    return c.json(
      {
        error: {
          code: 'ARCHIVE_HASH_MISMATCH',
          message: 'El hash SHA-256 calculado del ZIP no coincide con X-Archive-Sha256.',
          expected: declaredSha256,
          actual: computedSha256,
        },
      },
      422
    );
  }

  // Check existing archive for concurrency, idempotency, and net quota delta
  const existing = await c.env.DB.prepare(
    `SELECT version, revision, archive_sha256, archive_size, content_hash, deleted
     FROM resource_archives WHERE resource_id = ? AND owner_id = ?`
  )
    .bind(resourceId, user.id)
    .first<{
      version: string;
      revision: number;
      archive_sha256: string;
      archive_size: number;
      content_hash: string;
      deleted: number;
    }>();

  if (existing && existing.deleted === 0) {
    // Idempotent repeat: identical ZIP hash or identical logical content + version
    if (
      existing.archive_sha256 === computedSha256 ||
      (existing.version === version && contentHash && existing.content_hash === contentHash)
    ) {
      const seqRow = await c.env.DB.prepare(
        'SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?'
      )
        .bind(user.id)
        .first<{ seq: number }>();

      const idempRes: RemoteArchiveUploadResponse = {
        status: 'idempotent',
        resourceId,
        organizationId,
        version: existing.version,
        revision: existing.revision,
        archiveSha256: existing.archive_sha256,
        archiveSize: existing.archive_size,
        latestSequence: seqRow?.seq ?? 0,
        updatedAt: new Date().toISOString(),
      };
      return c.json(idempRes, 200);
    }

    // Same version with different content -> immutability conflict
    if (existing.version === version && existing.archive_sha256 !== computedSha256) {
      return c.json(
        {
          error: {
            code: 'VERSION_CONFLICT',
            message: `La versión ${version} ya existe remotamente con contenido diferente. Incrementa SemVer antes de publicar.`,
            remoteVersion: existing.version,
            remoteRevision: existing.revision,
            remoteSha256: existing.archive_sha256,
          },
        },
        409
      );
    }

    // Optimistic concurrency: stale baseRevision
    if (baseRevision > 0 && baseRevision < existing.revision) {
      return c.json(
        {
          error: {
            code: 'REVISION_CONFLICT',
            message: `Revisión remota más reciente (${existing.revision}) que la revisión base local (${baseRevision}). Sincroniza antes de sobrescribir.`,
            remoteVersion: existing.version,
            remoteRevision: existing.revision,
          },
        },
        409
      );
    }
  }

  // Quota check (net bytes delta accounting for replacement of existing active archive)
  const usageRow = await c.env.DB.prepare(
    'SELECT COALESCE(SUM(archive_size), 0) AS total FROM resource_archives WHERE owner_id = ? AND deleted = 0'
  )
    .bind(user.id)
    .first<{ total: number }>();

  const currentUsed = Number(usageRow?.total ?? 0);
  const replacedSize = existing && existing.deleted === 0 ? existing.archive_size : 0;
  const projectedUsed = currentUsed - replacedSize + bytes.byteLength;

  if (projectedUsed > SYNC_LIMITS.REMOTE_ZIP_BUDGET_BYTES) {
    return c.json(
      {
        error: {
          code: 'STORAGE_QUOTA_EXCEEDED',
          message: `La subida superaría el presupuesto remoto de ${SYNC_LIMITS.REMOTE_ZIP_BUDGET_BYTES} bytes (proyectado: ${projectedUsed} bytes).`,
          usedBytes: currentUsed,
          budgetBytes: SYNC_LIMITS.REMOTE_ZIP_BUDGET_BYTES,
          projectedBytes: projectedUsed,
        },
      },
      507
    );
  }

  const now = new Date().toISOString();
  const nextRevision = (existing?.revision ?? baseRevision) + 1;

  // Atomic consistent replacement in D1 using batch()
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO sync_devices (device_id, owner_id, device_name, app_version, last_seen_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(device_id) DO UPDATE SET device_name = excluded.device_name, app_version = excluded.app_version, last_seen_at = excluded.last_seen_at`
    ).bind(deviceId, user.id, deviceName, AIVORA_APP_VERSION, now),

    c.env.DB.prepare(
      `INSERT INTO organizations (id, owner_id, slug, name, description, kind, revision, deleted, updated_at)
       VALUES (?, ?, ?, ?, '', ?, 1, 0, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at, deleted = 0`
    ).bind(organizationId, user.id, orgSlug, orgName, orgKind, now),

    c.env.DB.prepare(
      `INSERT INTO resources (
         id, owner_id, organization_id, type, slug, display_name, description, latest_version,
         tags_json, license, classification, metadata_json, revision, deleted, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, '', ?, '[]', 'UNSPECIFIED', 'private', '{}', ?, 0, ?)
       ON CONFLICT(id) DO UPDATE SET
         organization_id = excluded.organization_id,
         type = excluded.type,
         slug = excluded.slug,
         display_name = excluded.display_name,
         latest_version = excluded.latest_version,
         revision = excluded.revision,
         deleted = 0,
         updated_at = excluded.updated_at`
    ).bind(resourceId, user.id, organizationId, resourceType, resourceSlug, displayName, version, nextRevision, now),

    c.env.DB.prepare(
      `INSERT INTO resource_archives (
         resource_id, owner_id, organization_id, version, revision,
         archive_blob, archive_sha256, archive_size, content_hash, updated_at, deleted
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
       ON CONFLICT(resource_id) DO UPDATE SET
         organization_id = excluded.organization_id,
         version = excluded.version,
         revision = excluded.revision,
         archive_blob = excluded.archive_blob,
         archive_sha256 = excluded.archive_sha256,
         archive_size = excluded.archive_size,
         content_hash = excluded.content_hash,
         updated_at = excluded.updated_at,
         deleted = 0`
    ).bind(
      resourceId,
      user.id,
      organizationId,
      version,
      nextRevision,
      bytes,
      computedSha256,
      bytes.byteLength,
      contentHash,
      now
    ),

    c.env.DB.prepare(
      `INSERT OR IGNORE INTO sync_events (owner_id, operation_id, entity_type, entity_id, action, revision, created_at)
       VALUES (?, ?, 'resource', ?, 'upsert', ?, ?)`
    ).bind(user.id, operationId, resourceId, nextRevision, now),
  ]);

  const seqRow = await c.env.DB.prepare(
    'SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?'
  )
    .bind(user.id)
    .first<{ seq: number }>();

  const response: RemoteArchiveUploadResponse = {
    status: 'applied',
    resourceId,
    organizationId,
    version,
    revision: nextRevision,
    archiveSha256: computedSha256,
    archiveSize: bytes.byteLength,
    latestSequence: seqRow?.seq ?? 0,
    updatedAt: now,
  };

  c.header('X-Archive-Sha256', computedSha256);
  c.header('X-Archive-Size', String(bytes.byteLength));
  c.header('X-Resource-Revision', String(nextRevision));
  c.header('X-Resource-Version', version);

  return c.json(response, 200);
});

// Binary ZIP download
app.get('/api/sync/archives/:resourceId', async (c) => {
  const user = c.get('user');
  const resourceId = c.req.param('resourceId').trim();

  const row = await c.env.DB.prepare(
    `SELECT archive_blob, archive_sha256, archive_size, version, revision, organization_id, content_hash, updated_at
     FROM resource_archives
     WHERE resource_id = ? AND owner_id = ? AND deleted = 0`
  )
    .bind(resourceId, user.id)
    .first<{
      archive_blob: ArrayBuffer | number[] | Uint8Array;
      archive_sha256: string;
      archive_size: number;
      version: string;
      revision: number;
      organization_id: string;
      content_hash: string;
      updated_at: string;
    }>();

  if (!row || !row.archive_blob) {
    return c.json(
      {
        error: {
          code: 'REMOTE_ARCHIVE_MISSING',
          message: 'No existe un paquete ZIP vigente para este recurso en el almacenamiento remoto.',
          resourceId,
        },
      },
      404
    );
  }

  const blobBytes =
    row.archive_blob instanceof Uint8Array
      ? row.archive_blob
      : row.archive_blob instanceof ArrayBuffer
        ? new Uint8Array(row.archive_blob)
        : new Uint8Array(row.archive_blob);

  return new Response(blobBytes as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Length': String(blobBytes.byteLength),
      'X-Archive-Sha256': row.archive_sha256,
      'X-Archive-Size': String(blobBytes.byteLength),
      'X-Resource-Version': row.version,
      'X-Resource-Revision': String(row.revision),
      'X-Organization-Id': row.organization_id,
      'X-Content-Hash': row.content_hash || '',
      'X-Correlation-Id': c.get('correlationId'),
      'Cache-Control': 'no-store',
    },
  });
});

// Authorized deletion of a remote archive
app.delete('/api/sync/archives/:resourceId', async (c) => {
  const user = c.get('user');
  const resourceId = c.req.param('resourceId').trim();
  const operationId = (c.req.header('x-operation-id') || crypto.randomUUID()).trim();
  const now = new Date().toISOString();

  const existing = await c.env.DB.prepare(
    'SELECT revision FROM resources WHERE id = ? AND owner_id = ?'
  )
    .bind(resourceId, user.id)
    .first<{ revision: number }>();

  const nextRevision = (existing?.revision ?? 0) + 1;

  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM resource_archives WHERE resource_id = ? AND owner_id = ?').bind(
      resourceId,
      user.id
    ),
    c.env.DB.prepare(
      'UPDATE resources SET deleted = 1, revision = ?, updated_at = ? WHERE id = ? AND owner_id = ?'
    ).bind(nextRevision, now, resourceId, user.id),
    c.env.DB.prepare(
      `INSERT OR IGNORE INTO sync_events (owner_id, operation_id, entity_type, entity_id, action, revision, created_at)
       VALUES (?, ?, 'resource', ?, 'delete', ?, ?)`
    ).bind(user.id, operationId, resourceId, nextRevision, now),
  ]);

  const seqRow = await c.env.DB.prepare(
    'SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?'
  )
    .bind(user.id)
    .first<{ seq: number }>();

  return c.json({ status: 'deleted', resourceId, revision: nextRevision, latestSequence: seqRow?.seq ?? 0 });
});

// Remote storage usage & quota metrics
app.get('/api/sync/storage', async (c) => {
  const user = c.get('user');

  const rowsRes = await c.env.DB.prepare(
    `SELECT
       r.id AS resource_id,
       r.organization_id,
       o.name AS organization_name,
       r.slug,
       r.display_name,
       COALESCE(a.version, r.latest_version) AS version,
       COALESCE(a.archive_size, 0) AS archive_size,
       CASE WHEN a.resource_id IS NOT NULL AND a.deleted = 0 AND a.archive_size > 0 THEN 1 ELSE 0 END AS has_archive,
       COALESCE(a.updated_at, r.updated_at) AS updated_at
     FROM resources r
     LEFT JOIN organizations o ON o.id = r.organization_id
     LEFT JOIN resource_archives a ON a.resource_id = r.id AND a.owner_id = r.owner_id
     WHERE r.owner_id = ? AND r.deleted = 0
     ORDER BY archive_size DESC`
  )
    .bind(user.id)
    .all<Record<string, unknown>>();

  const rows = rowsRes.results ?? [];
  let usedArchiveBytes = 0;
  let activePackagesCount = 0;
  let metadataOnlyCount = 0;
  const orgMap = new Map<string, { organizationId: string; organizationName: string; packagesCount: number; usedBytes: number }>();

  const byResource = rows.map((r) => {
    const hasArchive = Number(r['has_archive'] ?? 0) === 1;
    const size = hasArchive ? Number(r['archive_size'] ?? 0) : 0;
    const orgId = String(r['organization_id']);
    const orgName = String(r['organization_name'] ?? 'Organización');

    if (hasArchive) {
      usedArchiveBytes += size;
      activePackagesCount++;
    } else {
      metadataOnlyCount++;
    }

    const bucket = orgMap.get(orgId) ?? {
      organizationId: orgId,
      organizationName: orgName,
      packagesCount: 0,
      usedBytes: 0,
    };
    if (hasArchive) {
      bucket.packagesCount++;
      bucket.usedBytes += size;
    }
    orgMap.set(orgId, bucket);

    return {
      resourceId: String(r['resource_id']),
      organizationId: orgId,
      slug: String(r['slug']),
      displayName: String(r['display_name'] ?? r['slug']),
      version: String(r['version']),
      archiveSize: size,
      hasArchive,
      updatedAt: String(r['updated_at']),
    };
  });

  const budgetBytes = SYNC_LIMITS.REMOTE_ZIP_BUDGET_BYTES;
  const remainingBytes = Math.max(0, budgetBytes - usedArchiveBytes);
  const usageRatio = budgetBytes > 0 ? usedArchiveBytes / budgetBytes : 0;
  const alertLevel: RemoteStorageOverview['alertLevel'] =
    usageRatio >= SYNC_LIMITS.QUOTA_CRITICAL_RATIO
      ? 'critical'
      : usageRatio >= SYNC_LIMITS.QUOTA_HIGH_RATIO
        ? 'high'
        : usageRatio >= SYNC_LIMITS.QUOTA_WARN_RATIO
          ? 'warning'
          : 'ok';

  const overview: RemoteStorageOverview = {
    usedArchiveBytes,
    budgetBytes,
    remainingBytes,
    usageRatio,
    alertLevel,
    activePackagesCount,
    averagePackageBytes: activePackagesCount > 0 ? Math.round(usedArchiveBytes / activePackagesCount) : 0,
    metadataOnlyCount,
    byOrganization: Array.from(orgMap.values()),
    byResource,
  };

  return c.json(overview);
});

export default app;
