import { Hono } from 'hono';
import { z } from 'zod';
import { AIVORA_APP_VERSION, AIVORA_SYNC_PROTOCOL_VERSION } from '@aivora/contracts';
import { verifyIdentraAccessToken, type CloudEnv } from './auth.js';

type Variables = {
  user: { id: string; email: string; name: string };
};

const app = new Hono<{ Bindings: CloudEnv; Variables: Variables }>();

// Dynamic CORS
app.use('/api/*', async (c, next) => {
  const origin = c.req.header('origin');
  const allowed = (c.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (origin && allowed.includes(origin)) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    c.header('Access-Control-Max-Age', '86400');
    c.header('Vary', 'Origin');
  }
  if (c.req.method === 'OPTIONS') return c.body(null, 204);
  await next();
});

// Public endpoints
app.get('/api/health', (c) => c.json({ ok: true, service: 'aivora-cloud-api' }));

app.get('/api/version', (c) =>
  c.json({
    apiVersion: AIVORA_APP_VERSION,
    syncProtocolVersion: AIVORA_SYNC_PROTOCOL_VERSION,
    remoteSchemaVersion: 1,
    minimumCompatibleAppVersion: '1.0.0',
    serverTime: new Date().toISOString(),
  })
);

// Auth middleware for all protected /api/* routes (verificación local Ed25519 JWKS de Identra)
app.use('/api/*', async (c, next) => {
  const path = c.req.path;
  if (path === '/api/health' || path === '/api/version') {
    return next();
  }

  const authHeader = c.req.header('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: 'Token requerido.' } }, 401);
  }

  const issuer = (c.env.IDENTRA_ISSUER || '').trim();
  const jwksUrl = (c.env.IDENTRA_JWKS_URL || '').trim();
  const audience = (c.env.IDENTRA_AUDIENCE || '').trim();
  if (!issuer || !jwksUrl || !audience) {
    return c.json(
      { error: { code: 'SERVER_MISCONFIGURED', message: 'Falta configuración pública de Identra.' } },
      500,
    );
  }

  const claims = await verifyIdentraAccessToken(match[1], { issuer, jwksUrl, audience });
  if (!claims) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: 'Sesión inválida o expirada.' } }, 401);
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

const pushSchema = z.object({
  deviceId: z.string().min(1),
  deviceName: z.string().min(1),
  appVersion: z.string().min(1),
  operations: z
    .array(
      z.object({
        operationId: z.string().min(1),
        entityType: z.enum(['organization', 'resource', 'resource_version']),
        entityId: z.string().min(1),
        action: z.enum(['upsert', 'delete']),
        baseRevision: z.number().int().min(0),
        payload: z.record(z.unknown()),
        createdAt: z.string(),
      })
    )
    .max(200),
});

app.post('/api/sync/push', async (c) => {
  const user = c.get('user');
  const parsed = pushSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION', message: 'Lote de sincronización inválido.' } }, 400);
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO sync_devices (device_id, owner_id, device_name, app_version, last_seen_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(device_id) DO UPDATE SET device_name = excluded.device_name, app_version = excluded.app_version, last_seen_at = excluded.last_seen_at`
  )
    .bind(parsed.data.deviceId, user.id, parsed.data.deviceName, parsed.data.appVersion, now)
    .run();

  const results: {
    operationId: string;
    status: 'applied' | 'duplicate' | 'conflict' | 'rejected';
    newRevision?: number;
    reason?: string;
  }[] = [];

  for (const op of parsed.data.operations) {
    const dup = await c.env.DB.prepare('SELECT sequence FROM sync_events WHERE operation_id = ?')
      .bind(op.operationId)
      .first();
    if (dup) {
      results.push({ operationId: op.operationId, status: 'duplicate' });
      continue;
    }

    const nextRev = op.baseRevision + 1;
    const p = op.payload ?? {};

    if (op.entityType === 'organization') {
      await c.env.DB.prepare(
        `INSERT INTO organizations (id, owner_id, slug, name, description, kind, revision, deleted, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           slug = excluded.slug, name = excluded.name, description = excluded.description,
           kind = excluded.kind, revision = excluded.revision, deleted = excluded.deleted, updated_at = excluded.updated_at`
      )
        .bind(
          op.entityId,
          user.id,
          String(p['slug'] ?? op.entityId),
          String(p['name'] ?? 'Personal'),
          String(p['description'] ?? ''),
          String(p['kind'] ?? 'personal'),
          nextRev,
          op.action === 'delete' ? 1 : 0,
          now
        )
        .run();
    } else if (op.entityType === 'resource') {
      const orgObj = p['organization'] as Record<string, unknown> | undefined;
      const orgId = String(p['organizationId'] ?? orgObj?.['id'] ?? 'default-personal');
      await c.env.DB.prepare(
        `INSERT INTO organizations (id, owner_id, slug, name, description, kind, revision, deleted, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description, updated_at = excluded.updated_at`
      )
        .bind(
          orgId,
          user.id,
          String(orgObj?.['slug'] ?? 'personal'),
          String(orgObj?.['name'] ?? 'Personal'),
          String(orgObj?.['description'] ?? ''),
          String(orgObj?.['kind'] ?? 'personal'),
          now
        )
        .run();

      await c.env.DB.prepare(
        `INSERT INTO resources (
           id, owner_id, organization_id, type, slug, display_name, description, latest_version,
           tags_json, license, classification, metadata_json, revision, deleted, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           display_name = excluded.display_name, description = excluded.description,
           latest_version = excluded.latest_version, tags_json = excluded.tags_json,
           license = excluded.license, classification = excluded.classification,
           metadata_json = excluded.metadata_json, revision = excluded.revision,
           deleted = excluded.deleted, updated_at = excluded.updated_at`
      )
        .bind(
          op.entityId,
          user.id,
          orgId,
          String(p['type'] ?? 'skill'),
          String(p['slug'] ?? op.entityId),
          String(p['displayName'] ?? p['slug'] ?? op.entityId),
          String(p['description'] ?? ''),
          String(p['latestVersion'] ?? p['version'] ?? '1.0.0'),
          JSON.stringify(Array.isArray(p['tags']) ? p['tags'] : []),
          String(p['license'] ?? 'UNSPECIFIED'),
          String(p['classification'] ?? 'private'),
          JSON.stringify(p['metadata'] && typeof p['metadata'] === 'object' ? p['metadata'] : {}),
          nextRev,
          op.action === 'delete' ? 1 : 0,
          now
        )
        .run();
    }

    await c.env.DB.prepare(
      `INSERT INTO sync_events (owner_id, operation_id, entity_type, entity_id, action, revision, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(user.id, op.operationId, op.entityType, op.entityId, op.action, nextRev, now)
      .run();

    results.push({ operationId: op.operationId, status: 'applied', newRevision: nextRev });
  }

  const seqRow = await c.env.DB.prepare(
    'SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?'
  )
    .bind(user.id)
    .first<{ seq: number }>();

  return c.json({ results, latestSequence: seqRow?.seq ?? 0 });
});

app.get('/api/sync/pull', async (c) => {
  const user = c.get('user');
  const since = Math.max(0, Number(c.req.query('since') || 0));
  const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') || 100)));

  const seqRow = await c.env.DB.prepare(
    'SELECT COALESCE(MAX(sequence), 0) AS seq FROM sync_events WHERE owner_id = ?'
  )
    .bind(user.id)
    .first<{ seq: number }>();

  const orgs = await c.env.DB.prepare('SELECT * FROM organizations WHERE owner_id = ? AND deleted = 0')
    .bind(user.id)
    .all();

  const resources = await c.env.DB.prepare(
    'SELECT * FROM resources WHERE owner_id = ? AND deleted = 0 LIMIT ?'
  )
    .bind(user.id, limit)
    .all();

  const mappedOrgs = (orgs.results ?? []).map((r: Record<string, unknown>) => ({
    id: String(r['id']),
    slug: String(r['slug']),
    name: String(r['name']),
    description: String(r['description'] ?? ''),
    kind: String(r['kind'] ?? 'personal'),
    syncPolicy: 'remote-authorized',
    createdAt: String(r['updated_at']),
    updatedAt: String(r['updated_at']),
  }));

  const mappedResources = (resources.results ?? []).map((r: Record<string, unknown>) => ({
    id: String(r['id']),
    type: String(r['type']),
    namespace: 'remote',
    slug: String(r['slug']),
    displayName: String(r['display_name']),
    description: String(r['description'] ?? ''),
    organizationId: String(r['organization_id']),
    latestVersion: String(r['latest_version']),
    tags: JSON.parse(String(r['tags_json'] || '[]')),
    provenance: 'cloud:aivora-api',
    license: String(r['license'] ?? 'UNSPECIFIED'),
    compatibility: '',
    classification: String(r['classification'] ?? 'private'),
    syncPolicy: 'remote-authorized',
    status: 'active',
    metadata: JSON.parse(String(r['metadata_json'] || '{}')),
    embeddedCounts: { archetypes: 0, rules: 0, knowledge: 0, workflows: 0, mcp: 0 },
    hasLocalChanges: false,
    remoteAvailable: true,
    updateAvailable: false,
    installationCount: 0,
    createdAt: String(r['updated_at']),
    updatedAt: String(r['updated_at']),
  }));

  return c.json({
    since,
    latestSequence: seqRow?.seq ?? 0,
    hasMore: false,
    requiresFullResync: since === 0,
    organizations: mappedOrgs,
    resources: mappedResources,
    versions: [],
  });
});

export default app;
