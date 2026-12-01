import { randomUUID } from 'node:crypto';
import dns from 'node:dns';
import { existsSync, readFileSync, statSync } from 'node:fs';

dns.setDefaultResultOrder('ipv4first');
import { extname, join, resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import {
  AIVORA_APP_VERSION,
  compileTaskSpecification,
  slugify,
  type CompositionHistoryEntry,
  type CompositionTemplate,
  type Organization,
  type ResourceType,
  type SyncPolicy,
  type TaskSpecification,
} from '@aivora/contracts';
import { loadConfig } from './config.js';
import { LocalDatabase } from './db/database.js';
import { isPathInside, loopbackSecurityMiddleware } from './security/security.js';
import { collectDirectoryFiles, extractZipSafely } from './services/zip.service.js';
import { ResourceEngineService } from './services/resource-engine.service.js';
import { ProjectService } from './services/project.service.js';
import { AgentAdaptersService } from './services/agent-adapters.service.js';
import { WorkingCopyService } from './services/working-copy.service.js';
import { McpService } from './services/mcp.service.js';
import { ObservabilityService } from './services/observability.service.js';
import { SyncClientService } from './services/sync-client.service.js';
import { HealthService } from './services/health.service.js';

const config = loadConfig();
const database = new LocalDatabase(config.dbPath);
const observability = new ObservabilityService(database, config);
const resourceEngine = new ResourceEngineService(database, config);
const projectService = new ProjectService(database);
const agentAdapters = new AgentAdaptersService(database, config, resourceEngine, projectService);
const workingCopies = new WorkingCopyService(database, config, resourceEngine);
const mcpService = new McpService(database);
const syncClient = new SyncClientService(database, config, resourceEngine, observability);
const healthService = new HealthService(database, config, agentAdapters, syncClient, resourceEngine);

const app = new Hono();

app.use('/local-api/*', loopbackSecurityMiddleware(config.port));

// Global error handler
app.onError((err, c) => {
  console.error('[aivora-local-api]', err);
  return c.json(
    {
      error: {
        code: 'LOCAL_API_ERROR',
        message: err.message || 'Error interno del runtime local.',
      },
    },
    400
  );
});

// ========================
// Health & Version & Logs
// ========================
app.get('/local-api/health', (c) => c.json(healthService.getOverview()));

app.get('/local-api/version', (c) =>
  c.json({
    appVersion: AIVORA_APP_VERSION,
    nodeVersion: process.version,
    platform: process.platform,
    dataDir: config.dataDir,
    port: config.port,
  })
);

// ========================
// Organizations
// ========================
app.get('/local-api/organizations', (c) => {
  const rows = database.db
    .prepare('SELECT * FROM organizations ORDER BY created_at ASC')
    .all() as Record<string, unknown>[];
  const orgs: Organization[] = rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description),
    kind: r.kind as Organization['kind'],
    syncPolicy: r.sync_policy as SyncPolicy,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
  return c.json(orgs);
});

app.post('/local-api/organizations', async (c) => {
  const body = (await c.req.json()) as {
    name: string;
    description?: string;
    kind?: Organization['kind'];
    syncPolicy?: SyncPolicy;
  };
  if (!body.name?.trim()) {
    return c.json({ error: { code: 'VALIDATION', message: 'El nombre es obligatorio.' } }, 400);
  }
  const kind = body.kind ?? 'personal';
  // Enterprise organizations are strictly local-only by default; personal/team sync by default unless user opts out
  const syncPolicy: SyncPolicy =
    kind === 'enterprise' ? 'local-only' : body.syncPolicy ?? 'remote-authorized';
  const id = randomUUID();
  const slug = slugify(body.name);
  const now = new Date().toISOString();

  database.db
    .prepare(
      `INSERT INTO organizations (id, slug, name, description, kind, sync_policy, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, slug, body.name.trim(), body.description?.trim() ?? '', kind, syncPolicy, now, now);

  if (syncPolicy === 'remote-authorized') {
    resourceEngine.enqueueOutbox('organization', id, 'upsert', {
      id,
      slug,
      name: body.name.trim(),
      description: body.description?.trim() ?? '',
      kind,
      syncPolicy,
    });
  }

  database.logOperation('organization.create', 'completed', `Organización "${body.name}" creada`);

  return c.json(
    {
      id,
      slug,
      name: body.name.trim(),
      description: body.description?.trim() ?? '',
      kind,
      syncPolicy,
      createdAt: now,
      updatedAt: now,
    } satisfies Organization,
    201
  );
});

app.patch('/local-api/organizations/:id', async (c) => {
  const id = c.req.param('id');
  const existing = database.db
    .prepare('SELECT * FROM organizations WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Organización no encontrada.' } }, 404);
  }
  const body = (await c.req.json()) as {
    name?: string;
    description?: string;
    kind?: Organization['kind'];
    syncPolicy?: SyncPolicy;
  };
  const nextName = body.name?.trim() || String(existing.name);
  const nextDesc = body.description !== undefined ? body.description.trim() : String(existing.description);
  const nextKind = body.kind ?? (existing.kind as Organization['kind']);
  const nextSync: SyncPolicy =
    nextKind === 'enterprise'
      ? 'local-only'
      : body.syncPolicy ?? (existing.sync_policy as SyncPolicy);
  const now = new Date().toISOString();

  database.db
    .prepare(
      `UPDATE organizations SET name = ?, description = ?, kind = ?, sync_policy = ?, revision = revision + 1, updated_at = ? WHERE id = ?`
    )
    .run(nextName, nextDesc, nextKind, nextSync, now, id);

  if (nextSync === 'remote-authorized') {
    resourceEngine.enqueueOutbox(
      'organization',
      id,
      'upsert',
      {
        id,
        slug: String(existing.slug),
        name: nextName,
        description: nextDesc,
        kind: nextKind,
        syncPolicy: nextSync,
      },
      Number(existing.revision ?? 0)
    );
  } else {
    database.db
      .prepare("DELETE FROM sync_outbox WHERE entity_type = 'organization' AND entity_id = ? AND status = 'pending'")
      .run(id);
  }

  database.logOperation('organization.update', 'completed', `Organización "${nextName}" actualizada`);
  return c.json({
    id,
    slug: String(existing.slug),
    name: nextName,
    description: nextDesc,
    kind: nextKind,
    syncPolicy: nextSync,
    createdAt: String(existing.created_at),
    updatedAt: now,
  } satisfies Organization);
});

app.delete('/local-api/organizations/:id', (c) => {
  const id = c.req.param('id');
  const existing = database.db
    .prepare('SELECT id, sync_policy, revision FROM organizations WHERE id = ?')
    .get(id) as { id: string; sync_policy: SyncPolicy; revision?: number } | undefined;
  database.db.prepare('DELETE FROM organizations WHERE id = ?').run(id);
  if (existing?.sync_policy === 'remote-authorized') {
    resourceEngine.enqueueOutbox('organization', id, 'delete', { id }, Number(existing.revision ?? 0));
  }
  return c.json({ deleted: true });
});

// ========================
// Resources & Import & Export & CDK
// ========================
app.get('/local-api/resources', (c) => {
  const organizationId = c.req.query('organizationId') || undefined;
  const type = (c.req.query('type') as ResourceType | undefined) || undefined;
  const query = c.req.query('q') || undefined;
  return c.json(resourceEngine.listResources({ organizationId, type, query }));
});

app.get('/local-api/resources/:id', (c) => {
  const id = c.req.param('id');
  const resource = resourceEngine.getResourceById(id);
  if (!resource) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Recurso no encontrado.' } }, 404);
  }
  const versions = resourceEngine.listVersions(id);
  const relations = resourceEngine.getRelations(id);
  const files = resourceEngine.listVersionFiles(id, resource.latestVersion);
  const embeddedResources = resourceEngine.getEmbeddedResourcesForVersion(id, resource.latestVersion);
  const installations = agentAdapters.listInstallations({ resourceId: id });
  return c.json({ resource, versions, relations, files, embeddedResources, installations });
});

app.get('/local-api/resources/:id/versions/:version/files', (c) => {
  const id = c.req.param('id');
  const version = c.req.param('version');
  return c.json(resourceEngine.listVersionFiles(id, version));
});

app.get('/local-api/resources/:id/versions/:version/file', (c) => {
  const id = c.req.param('id');
  const version = c.req.param('version');
  const path = c.req.query('path') || '';
  const result = resourceEngine.readVersionFileContent(id, version, path);
  if (!result) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Archivo no encontrado.' } }, 404);
  }
  return c.json(result);
});

app.get('/local-api/resources/:id/diff', (c) => {
  const id = c.req.param('id');
  const from = c.req.query('from') || '';
  const to = c.req.query('to') || '';
  return c.json(workingCopies.diffVersions(id, from, to));
});

// Inspect a candidate new version (ZIP, local directory, or working copy) against an existing resource
app.post('/local-api/resources/:id/versions/inspect', async (c) => {
  const id = c.req.param('id');
  const resource = resourceEngine.getResourceById(id);
  if (!resource) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Recurso no encontrado.' } }, 404);
  }

  const contentType = c.req.header('content-type') || '';
  let files: { relativePath: string; content: Buffer }[] = [];
  let sourceLabel = 'ZIP';
  const extraWarnings: string[] = [];

  if (contentType.includes('multipart/form-data')) {
    const form = await c.req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return c.json({ error: { code: 'VALIDATION', message: 'Adjunta un archivo ZIP.' } }, 400);
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const extracted = await extractZipSafely(buf, config);
    files = extracted.files;
    extraWarnings.push(...extracted.warnings);
    sourceLabel = `ZIP: ${file.name}`;
  } else {
    const body = (await c.req.json()) as { directoryPath?: string; workingCopyId?: string };
    if (body.workingCopyId) {
      const wc = workingCopies.getWorkingCopyById(body.workingCopyId);
      if (!wc || wc.resourceId !== id) {
        return c.json({ error: { code: 'NOT_FOUND', message: 'Copia de trabajo no encontrada para este recurso.' } }, 404);
      }
      files = existsSync(wc.localPath) ? collectDirectoryFiles(wc.localPath) : [];
      sourceLabel = `Copia de desarrollo (base v${wc.baseVersion})`;
    } else if (body.directoryPath) {
      const dir = resolve(body.directoryPath.trim());
      if (!existsSync(dir) || !statSync(dir).isDirectory()) {
        return c.json({ error: { code: 'NOT_FOUND', message: 'Directorio local no encontrado.' } }, 400);
      }
      files = collectDirectoryFiles(dir);
      sourceLabel = `Directorio: ${dir}`;
    } else {
      return c.json({ error: { code: 'VALIDATION', message: 'Proporciona un ZIP, un directorio o una copia de trabajo.' } }, 400);
    }
  }

  const preview = resourceEngine.inspectFiles(files);
  preview.warnings.push(...extraWarnings);
  preview.duplicates = resourceEngine.detectDuplicates({
    organizationId: resource.organizationId,
    namespace: resource.namespace,
    type: resource.type,
    slug: resource.slug,
    version: preview.version,
    manifestHash: preview.manifestHash,
  });

  const diff = workingCopies.diffExtractedFilesAgainstVersion(
    id,
    resource.latestVersion,
    files,
    `Candidata v${preview.version} (${sourceLabel})`
  );

  const prevEmbedded = resourceEngine.getEmbeddedResourcesForVersion(id, resource.latestVersion);
  const prevEmbPaths = new Set(prevEmbedded.map((e) => e.relativePath));
  const nextEmbPaths = new Set(preview.embeddedResources.map((e) => e.relativePath));
  const embeddedDelta = {
    added: preview.embeddedResources.filter((e) => !prevEmbPaths.has(e.relativePath)),
    removed: prevEmbedded.filter((e) => !nextEmbPaths.has(e.relativePath)),
    totalBefore: prevEmbedded.length,
    totalAfter: preview.embeddedResources.length,
  };

  const changelogFile = files.find((f) => f.relativePath.toLowerCase() === 'changelog.md');
  const changelogContent = changelogFile ? changelogFile.content.toString('utf8') : null;

  let identityStatus: 'match' | 'idempotent' | 'immutable-conflict' | 'slug-mismatch' = 'match';
  if (preview.slug !== resource.slug) {
    identityStatus = 'slug-mismatch';
  } else if (preview.duplicates.some((d) => d.kind === 'idempotent-match')) {
    identityStatus = 'idempotent';
  } else if (preview.duplicates.some((d) => d.kind === 'immutable-conflict')) {
    identityStatus = 'immutable-conflict';
  }

  const installations = agentAdapters.listInstallations({ resourceId: id });
  return c.json({
    resource,
    sourceLabel,
    identityStatus,
    preview,
    diff,
    embeddedDelta,
    changelogContent,
    installations,
  });
});

// Publish a new version directly for an existing resource (preserves UUID, org, namespace, syncPolicy, history)
app.post('/local-api/resources/:id/versions/publish', async (c) => {
  const id = c.req.param('id');
  const resource = resourceEngine.getResourceById(id);
  if (!resource) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Recurso no encontrado.' } }, 404);
  }

  const contentType = c.req.header('content-type') || '';
  let files: { relativePath: string; content: Buffer }[] = [];
  let versionOverride: string | undefined;
  let changelog = '';
  let provenance = 'version-upload';
  let workingCopyIdToReset: string | null = null;

  if (contentType.includes('multipart/form-data')) {
    const form = await c.req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return c.json({ error: { code: 'VALIDATION', message: 'Adjunta un archivo ZIP.' } }, 400);
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const extracted = await extractZipSafely(buf, config);
    files = extracted.files;
    versionOverride = form.get('version') ? String(form.get('version')).trim() : undefined;
    changelog = form.get('changelog') ? String(form.get('changelog')).trim() : '';
    provenance = `zip:${file.name}`;
  } else {
    const body = (await c.req.json()) as {
      directoryPath?: string;
      workingCopyId?: string;
      version?: string;
      changelog?: string;
    };
    versionOverride = body.version?.trim() || undefined;
    changelog = body.changelog?.trim() || '';
    if (body.workingCopyId) {
      const wc = workingCopies.getWorkingCopyById(body.workingCopyId);
      if (!wc || wc.resourceId !== id) {
        return c.json({ error: { code: 'NOT_FOUND', message: 'Copia de trabajo no encontrada.' } }, 404);
      }
      files = existsSync(wc.localPath) ? collectDirectoryFiles(wc.localPath) : [];
      provenance = 'local-working-copy';
      workingCopyIdToReset = wc.id;
    } else if (body.directoryPath) {
      const dir = resolve(body.directoryPath.trim());
      if (!existsSync(dir) || !statSync(dir).isDirectory()) {
        return c.json({ error: { code: 'NOT_FOUND', message: 'Directorio local no encontrado.' } }, 400);
      }
      files = collectDirectoryFiles(dir);
      provenance = `local-dir:${dir}`;
    } else {
      return c.json({ error: { code: 'VALIDATION', message: 'Proporciona un ZIP, directorio o copia de trabajo.' } }, 400);
    }
  }

  const result = resourceEngine.importResource({
    organizationId: resource.organizationId,
    namespace: resource.namespace,
    type: resource.type,
    slug: resource.slug,
    displayName: resource.displayName,
    syncPolicy: resource.syncPolicy,
    classification: resource.classification,
    version: versionOverride,
    changelog: changelog || undefined,
    provenance,
    files,
  });

  if (workingCopyIdToReset) {
    const now = new Date().toISOString();
    database.db
      .prepare(
        `UPDATE working_copies SET base_version = ?, status = 'clean', changed_files_count = 0, last_scanned_at = ? WHERE id = ?`
      )
      .run(result.version.version, now, workingCopyIdToReset);
  }

  return c.json(result, 201);
});

app.get('/local-api/resources/:id/export', async (c) => {
  const id = c.req.param('id');
  const version = c.req.query('version') || undefined;
  const { filename, buffer } = await resourceEngine.exportResourceZip(id, version);
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
});

app.get('/local-api/resources/:id/impact', (c) => {
  return c.json(resourceEngine.getResourceImpact(c.req.param('id')));
});

app.post('/local-api/resources/:id/extract-embedded', async (c) => {
  const body = (await c.req.json()) as {
    sourceVersion?: string;
    relativePath: string;
    organizationId?: string;
    namespace?: string;
    displayName?: string;
    slug?: string;
    version?: string;
  };
  return c.json(
    resourceEngine.extractEmbeddedResource({
      sourceResourceId: c.req.param('id'),
      ...body,
    }),
    201
  );
});

app.delete('/local-api/resources/:id', (c) => {
  resourceEngine.deleteResource(c.req.param('id'));
  return c.json({ deleted: true });
});

// Inspect ZIP before importing (with duplicate & conflict detection)
app.post('/local-api/resources/import/inspect-zip', async (c) => {
  const form = await c.req.formData();
  const file = form.get('file');
  const organizationId = form.get('organizationId') ? String(form.get('organizationId')) : undefined;
  const namespace = form.get('namespace') ? String(form.get('namespace')) : undefined;
  if (!(file instanceof File)) {
    return c.json({ error: { code: 'VALIDATION', message: 'Adjunta un archivo ZIP.' } }, 400);
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const extracted = await extractZipSafely(buf, config);
  const preview = resourceEngine.inspectFiles(extracted.files);
  preview.warnings.push(...extracted.warnings);
  if (organizationId) {
    preview.duplicates = resourceEngine.detectDuplicates({
      organizationId,
      namespace,
      type: preview.type,
      slug: preview.slug,
      version: preview.version,
      manifestHash: preview.manifestHash,
    });
  }
  return c.json(preview);
});

// Import ZIP
app.post('/local-api/resources/import/zip', async (c) => {
  const form = await c.req.formData();
  const file = form.get('file');
  const organizationId = String(form.get('organizationId') || '');
  const namespace = form.get('namespace') ? String(form.get('namespace')) : undefined;
  const displayName = form.get('displayName') ? String(form.get('displayName')) : undefined;
  const syncPolicy = form.get('syncPolicy') ? (String(form.get('syncPolicy')) as SyncPolicy) : undefined;

  if (!(file instanceof File) || !organizationId) {
    return c.json(
      { error: { code: 'VALIDATION', message: 'Se requiere archivo ZIP y organización.' } },
      400
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const extracted = await extractZipSafely(buf, config);
  const result = resourceEngine.importResource({
    organizationId,
    namespace,
    files: extracted.files,
    provenance: `zip:${file.name}`,
    displayName,
    syncPolicy,
  });
  return c.json(result, 201);
});

// Import from local directory
app.post('/local-api/resources/import/directory', async (c) => {
  const body = (await c.req.json()) as {
    organizationId: string;
    directoryPath: string;
    displayName?: string;
    syncPolicy?: SyncPolicy;
  };
  const dir = resolve(body.directoryPath.trim());
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Directorio local no encontrado.' } }, 400);
  }
  const files = collectDirectoryFiles(dir);
  const result = resourceEngine.importResource({
    organizationId: body.organizationId,
    files,
    provenance: `local-dir:${dir}`,
    displayName: body.displayName,
    syncPolicy: body.syncPolicy,
  });
  return c.json(result, 201);
});

// Author / create resource directly (Markdown + metadata)
app.post('/local-api/resources/create', async (c) => {
  const body = (await c.req.json()) as {
    organizationId: string;
    type: ResourceType;
    displayName: string;
    slug?: string;
    version?: string;
    contentMarkdown: string;
    syncPolicy?: SyncPolicy;
  };
  const fileNameMap: Record<ResourceType, string> = {
    skill: 'SKILL.md',
    archetype: 'ARCHETYPE.md',
    rule: 'RULE.md',
    knowledge: 'KNOWLEDGE.md',
  };
  const result = resourceEngine.importResource({
    organizationId: body.organizationId,
    type: body.type,
    displayName: body.displayName,
    slug: body.slug,
    version: body.version ?? '1.0.0',
    syncPolicy: body.syncPolicy,
    provenance: 'authored-in-aivora',
    files: [
      {
        relativePath: fileNameMap[body.type],
        content: Buffer.from(body.contentMarkdown, 'utf8'),
      },
    ],
  });
  return c.json(result, 201);
});

// Load optional synthetic validation examples
app.post('/local-api/resources/load-examples', async (c) => {
  const body = (await c.req.json()) as { organizationId: string };
  const result = resourceEngine.loadSyntheticExamples(body.organizationId);
  return c.json(result, 201);
});

// Export Content Development Kit ZIP
app.get('/local-api/cdk/export', async () => {
  const { filename, buffer } = await resourceEngine.exportCdkZip();
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
});

// ========================
// Projects
// ========================
app.get('/local-api/projects', (c) => {
  const organizationId = c.req.query('organizationId') || undefined;
  return c.json(projectService.listProjects(organizationId));
});

app.post('/local-api/projects', async (c) => {
  const body = (await c.req.json()) as { name?: string; rootPath: string; organizationId: string };
  const project = projectService.registerProject(body);
  return c.json(project, 201);
});

app.post('/local-api/projects/discover', async (c) => {
  const body = (await c.req.json()) as { parentDir: string; maxDepth?: number };
  return c.json(projectService.discoverRepositories(body.parentDir, body.maxDepth ?? 2));
});

app.patch('/local-api/projects/:id', async (c) => {
  const body = (await c.req.json()) as { name?: string; rootPath?: string; organizationId?: string };
  return c.json(projectService.updateProject(c.req.param('id'), body));
});

app.delete('/local-api/projects/:id', (c) => {
  projectService.unlinkProject(c.req.param('id'));
  return c.json({ deleted: true });
});

// ========================
// Agents & Installations
// ========================
app.get('/local-api/agents', (c) => c.json(agentAdapters.detectAgents()));

app.get('/local-api/installations', (c) => {
  return c.json(
    agentAdapters.listInstallations({
      resourceId: c.req.query('resourceId') || undefined,
      projectId: c.req.query('projectId') || undefined,
      agentId: c.req.query('agentId') || undefined,
      organizationId: c.req.query('organizationId') || undefined,
    })
  );
});

app.post('/local-api/installations/plan', async (c) => {
  const body = await c.req.json();
  return c.json(agentAdapters.planInstallation(body));
});

app.post('/local-api/installations/plan-batch', async (c) => {
  const body = await c.req.json();
  return c.json(agentAdapters.planBatchInstallation(body));
});

app.post('/local-api/installations', async (c) => {
  const body = await c.req.json();
  return c.json(agentAdapters.installResource(body), 201);
});

app.post('/local-api/installations/batch', async (c) => {
  const body = await c.req.json();
  return c.json(agentAdapters.installBatch(body), 201);
});

app.post('/local-api/installations/:id/verify', (c) => {
  return c.json(agentAdapters.verifyInstallation(c.req.param('id')));
});

app.post('/local-api/installations/:id/repair', (c) => {
  return c.json(agentAdapters.repairInstallation(c.req.param('id')));
});

app.post('/local-api/installations/:id/switch-version', async (c) => {
  const body = (await c.req.json()) as { version: string; overwriteUnmanaged?: boolean };
  if (!body.version?.trim()) {
    return c.json({ error: { code: 'VALIDATION', message: 'Especifica la versión destino.' } }, 400);
  }
  return c.json(
    agentAdapters.switchInstallationVersion(
      c.req.param('id'),
      body.version.trim(),
      Boolean(body.overwriteUnmanaged)
    )
  );
});

app.post('/local-api/installations/bulk-action', async (c) => {
  const body = (await c.req.json()) as {
    installationIds: string[];
    action: 'verify' | 'update-version' | 'repair' | 'reinstall' | 'uninstall';
    version?: string;
  };
  if (!Array.isArray(body.installationIds) || body.installationIds.length === 0) {
    return c.json({ error: { code: 'VALIDATION', message: 'Selecciona al menos una instalación.' } }, 400);
  }
  return c.json(agentAdapters.bulkAction(body));
});

app.delete('/local-api/installations/:id', (c) => {
  return c.json(agentAdapters.uninstallResource(c.req.param('id')));
});

// ========================
// Working Copies & Local Changes & Publishing
// ========================
app.get('/local-api/working-copies', (c) => c.json(workingCopies.listWorkingCopies()));

app.post('/local-api/working-copies', async (c) => {
  const body = (await c.req.json()) as { resourceId: string; baseVersion?: string };
  return c.json(workingCopies.openForDevelopment(body.resourceId, body.baseVersion), 201);
});

app.get('/local-api/working-copies/:id/diff', (c) => {
  return c.json(workingCopies.scanWorkingCopy(c.req.param('id')));
});

app.post('/local-api/working-copies/:id/publish', async (c) => {
  const body = (await c.req.json()) as { newVersion?: string; changelog: string };
  return c.json(
    workingCopies.publishFromWorkingCopy({
      workingCopyId: c.req.param('id'),
      newVersion: body.newVersion,
      changelog: body.changelog,
    }),
    201
  );
});

app.delete('/local-api/working-copies/:id', (c) => {
  workingCopies.closeWorkingCopy(c.req.param('id'), c.req.query('deleteFolder') === 'true');
  return c.json({ closed: true });
});

// ========================
// MCP Manager
// ========================
app.get('/local-api/mcp', (c) => {
  return c.json(mcpService.listServers(c.req.query('organizationId') || undefined));
});

app.post('/local-api/mcp', async (c) => {
  const body = await c.req.json();
  return c.json(mcpService.registerServer(body), 201);
});

app.post('/local-api/mcp/:id/authorize', async (c) => {
  const body = (await c.req.json()) as { authorized: boolean };
  return c.json(mcpService.authorizeServer(c.req.param('id'), Boolean(body.authorized)));
});

app.delete('/local-api/mcp/:id', (c) => {
  mcpService.deleteServer(c.req.param('id'));
  return c.json({ deleted: true });
});

// ========================
// Composer, Prompt Compiler, Templates & History
// ========================
app.post('/local-api/compositions/compile', async (c) => {
  const spec = (await c.req.json()) as TaskSpecification;

  // Hydrate full Markdown content when mode requires it (standard/standalone or mandatory rules)
  const hydrate = (list: TaskSpecification['skills']) =>
    list.map((item) => {
      if (item.contentMarkdown) return item;
      const files = resourceEngine.listVersionFiles(item.resourceId, item.version);
      const primary = files.find((f) =>
        ['SKILL.md', 'ARCHETYPE.md', 'RULE.md', 'KNOWLEDGE.md'].includes(f.relativePath)
      );
      if (!primary) return item;
      const read = resourceEngine.readVersionFileContent(item.resourceId, item.version, primary.relativePath);
      return { ...item, contentMarkdown: read?.content };
    });

  const hydratedSpec: TaskSpecification = {
    ...spec,
    skills: hydrate(spec.skills ?? []),
    archetypes: hydrate(spec.archetypes ?? []),
    rules: hydrate(spec.rules ?? []),
    knowledge: hydrate(spec.knowledge ?? []),
  };

  const compiled = compileTaskSpecification(hydratedSpec);

  // Save to history
  const histId = randomUUID();
  const now = new Date().toISOString();
  database.db
    .prepare(
      `INSERT INTO composition_history (
        id, organization_id, title, agent_id, mode, specification_json, compiled_prompt, estimated_tokens, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'generated', ?)`
    )
    .run(
      histId,
      spec.organizationId,
      spec.objective || 'Composición sin título',
      spec.agentId,
      spec.mode,
      JSON.stringify(spec),
      compiled.prompt,
      compiled.estimatedTokens,
      now
    );

  return c.json({ historyId: histId, ...compiled });
});

app.get('/local-api/compositions/templates', (c) => {
  const orgId = c.req.query('organizationId');
  const rows = (
    orgId
      ? database.db
          .prepare('SELECT * FROM composition_templates WHERE organization_id = ? ORDER BY updated_at DESC')
          .all(orgId)
      : database.db.prepare('SELECT * FROM composition_templates ORDER BY updated_at DESC').all()
  ) as Record<string, unknown>[];

  const list: CompositionTemplate[] = rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description),
    organizationId: String(r.organization_id),
    specification: JSON.parse(String(r.specification_json)),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
  return c.json(list);
});

app.post('/local-api/compositions/templates', async (c) => {
  const body = (await c.req.json()) as {
    name: string;
    description?: string;
    organizationId: string;
    specification: CompositionTemplate['specification'];
  };
  const id = randomUUID();
  const now = new Date().toISOString();
  database.db
    .prepare(
      `INSERT INTO composition_templates (id, name, description, organization_id, specification_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, body.name.trim(), body.description?.trim() ?? '', body.organizationId, JSON.stringify(body.specification), now, now);
  return c.json({ id, ...body, createdAt: now, updatedAt: now }, 201);
});

app.get('/local-api/compositions/history', (c) => {
  const rows = database.db
    .prepare('SELECT * FROM composition_history ORDER BY created_at DESC LIMIT 50')
    .all() as Record<string, unknown>[];
  const list: CompositionHistoryEntry[] = rows.map((r) => ({
    id: String(r.id),
    organizationId: String(r.organization_id),
    title: String(r.title),
    agentId: String(r.agent_id),
    mode: r.mode as CompositionHistoryEntry['mode'],
    specification: JSON.parse(String(r.specification_json)),
    compiledPrompt: String(r.compiled_prompt),
    estimatedTokens: Number(r.estimated_tokens),
    status: r.status as CompositionHistoryEntry['status'],
    createdAt: String(r.created_at),
  }));
  return c.json(list);
});

app.patch('/local-api/compositions/history/:id/status', async (c) => {
  const body = (await c.req.json()) as { status: CompositionHistoryEntry['status'] };
  database.db
    .prepare('UPDATE composition_history SET status = ? WHERE id = ?')
    .run(body.status, c.req.param('id'));
  return c.json({ updated: true });
});

// ========================
// Sync & Auth
// ========================
app.get('/local-api/sync/status', (c) => c.json(syncClient.getStatus()));

app.get('/local-api/sync/sessions', (c) => c.json(syncClient.listSessions()));

app.post('/local-api/sync/config', async (c) => {
  const body = (await c.req.json()) as { cloudApiUrl: string | null };
  syncClient.setCloudUrl(body.cloudApiUrl);
  return c.json(syncClient.getStatus());
});

app.post('/local-api/sync/device', async (c) => {
  const body = (await c.req.json()) as { deviceName: string };
  syncClient.setDeviceName(body.deviceName);
  return c.json(syncClient.getStatus());
});

app.patch('/local-api/resources/:id/sync-policy', async (c) => {
  const body = (await c.req.json()) as { syncPolicy?: SyncPolicy };
  if (body.syncPolicy !== 'local-only' && body.syncPolicy !== 'remote-authorized') {
    return c.json({ error: { code: 'VALIDATION', message: 'Política de sincronización inválida.' } }, 400);
  }
  const updated = resourceEngine.updateResourceSyncPolicy(c.req.param('id'), body.syncPolicy);
  return c.json(updated);
});

// Strict sanitized session DTO — NEVER exposes access/refresh tokens
app.get('/local-api/auth/session', (c) => c.json(syncClient.getSanitizedAuthSession()));

app.post('/local-api/auth/login', async (c) => {
  const body = (await c.req.json()) as { email: string; password: string; cloudApiUrl?: string };
  const session = await syncClient.login(body.email, body.password, body.cloudApiUrl);
  return c.json(session);
});

app.post('/local-api/auth/logout', (c) => {
  syncClient.logout();
  return c.json({ ok: true });
});

app.post('/local-api/sync/run', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { direction?: 'push' | 'pull' | 'both' };
  const result = await syncClient.runManualSync(body.direction ?? 'both');
  return c.json(result);
});

app.post('/local-api/sync/push', async (c) => {
  const result = await syncClient.runManualSync('push');
  return c.json(result);
});

app.post('/local-api/sync/pull', async (c) => {
  const result = await syncClient.runManualSync('pull');
  return c.json(result);
});

app.post('/local-api/sync/reconcile', async (c) => {
  const result = await syncClient.reconcile();
  return c.json(result);
});

app.get('/local-api/sync/storage', async (c) => {
  const overview = await syncClient.getStorageOverview();
  return c.json(overview);
});

// ========================
// Resource Diagnostics & Verification
// ========================
app.get('/local-api/resources/:id/diagnostics', async (c) => {
  const checkRemote = c.req.query('checkRemote') === 'true';
  const report = await syncClient.diagnoseResource(c.req.param('id'), checkRemote);
  return c.json(report);
});

app.post('/local-api/resources/:id/verify-local', (c) => {
  const result = resourceEngine.verifyLocalResourceIntegrity(c.req.param('id'));
  observability.emit({
    component: 'diagnostics',
    event: 'LOCAL_INTEGRITY_VERIFIED',
    category: 'diagnostics',
    resourceId: c.req.param('id'),
    stage: 'verify_local',
    status: result.integrityVerified ? 'ok' : 'failed',
    errorCode: result.integrityVerified ? null : 'LOCAL_FILES_MISSING',
    message: result.integrityVerified
      ? `Integridad local verificada (${result.presentFiles}/${result.expectedFiles} archivos).`
      : `Faltan ${result.missingFiles.length} archivo(s) y ${result.corruptedFiles.length} corrupto(s).`,
  });
  return c.json(result);
});

app.post('/local-api/resources/:id/verify-remote', async (c) => {
  const result = await syncClient.verifyRemoteBackup(c.req.param('id'));
  return c.json(result);
});

app.post('/local-api/resources/:id/retry-push', async (c) => {
  const result = await syncClient.pushSingleResource(c.req.param('id'));
  return c.json(result);
});

// ========================
// Structured Observability Logs & Timelines
// ========================
app.get('/local-api/logs', (c) => {
  const res = observability.query({
    level: c.req.query('level') || undefined,
    category: c.req.query('category') || undefined,
    component: c.req.query('component') || undefined,
    status: c.req.query('status') || undefined,
    errorCode: c.req.query('errorCode') || undefined,
    resourceId: c.req.query('resourceId') || undefined,
    organizationId: c.req.query('organizationId') || undefined,
    sessionId: c.req.query('sessionId') || undefined,
    correlationId: c.req.query('correlationId') || undefined,
    search: c.req.query('search') || undefined,
    from: c.req.query('from') || undefined,
    to: c.req.query('to') || undefined,
    page: Number(c.req.query('page') || 1),
    pageSize: Number(c.req.query('pageSize') || 50),
  });
  return c.json(res);
});

app.get('/local-api/logs/sessions/:sessionId/timeline', (c) => {
  return c.json(observability.getSessionTimeline(c.req.param('sessionId')));
});

app.get('/local-api/logs/config', (c) => c.json(observability.getConfig()));

app.patch('/local-api/logs/config', async (c) => {
  const body = (await c.req.json()) as {
    level?: 'TRACE' | 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
    retentionDays?: number;
    budgetBytes?: number;
  };
  return c.json(observability.updateConfig(body));
});

app.get('/local-api/logs/export', (c) => {
  const data = observability.query({ page: 1, pageSize: 200 });
  c.header('Content-Type', 'application/json; charset=utf-8');
  c.header('Content-Disposition', 'attachment; filename="aivora-diagnostics-sanitized.json"');
  return c.body(JSON.stringify({ exportedAt: new Date().toISOString(), ...data }, null, 2));
});

app.delete('/local-api/logs', (c) => c.json(observability.clearLogs()));

// ========================
// Static Angular SPA Serving (same origin :4316)
// ========================
const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

// Kill-switch para navegadores que aún tengan registrado el antiguo ngsw-worker.js de PWA
app.get('/ngsw-worker.js', () => {
  const killSwitch = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) client.navigate(client.url);
  })());
});
`;
  return new Response(killSwitch, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
});

app.get('*', (c) => {
  if (!config.webDistDir || !existsSync(config.webDistDir)) {
    return c.text(
      'Aivora Local API activa en /local-api/. Ejecuta el frontend Angular o compílalo con npm run build:web.',
      200
    );
  }

  const reqPath = c.req.path === '/' ? '/index.html' : c.req.path;
  const candidate = resolve(config.webDistDir, reqPath.replace(/^\/+/, ''));

  if (isPathInside(config.webDistDir, candidate) && existsSync(candidate) && statSync(candidate).isFile()) {
    const ext = extname(candidate).toLowerCase();
    const content = readFileSync(candidate);
    const headers: Record<string, string> = {
      'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
    };
    if (ext === '.html') {
      headers['Cache-Control'] = 'no-store, no-cache, must-revalidate';
    }
    return new Response(new Uint8Array(content), { headers });
  }

  // Never mask missing static assets (.svg, .js, .css, .png, etc.) with index.html
  if (extname(reqPath)) {
    return c.notFound();
  }

  const indexFile = join(config.webDistDir, 'index.html');
  if (existsSync(indexFile)) {
    return new Response(readFileSync(indexFile, 'utf8'), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  }

  return c.notFound();
});

const server = serve(
  {
    fetch: app.fetch,
    hostname: config.host,
    port: config.port,
  },
  (info) => {
    console.log(`[aivora-local-api] Escuchando en http://${info.address}:${info.port}`);
    console.log(`[aivora-local-api] Directorio de datos: ${config.dataDir}`);
  }
);

const gracefulShutdown = () => {
  console.log('[aivora-local-api] Cerrando servidor y base de datos SQLite...');
  server.close(() => {
    database.db.close();
    process.exit(0);
  });
};

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);
