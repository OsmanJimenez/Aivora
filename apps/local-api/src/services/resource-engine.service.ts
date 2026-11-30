import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import semver from 'semver';
import YAML from 'yaml';
import {
  isValidResourceSlug,
  slugify,
  type AivoraManifest,
  type DuplicateMatchInfo,
  type EmbeddedResourceItem,
  type ResourceClassification,
  type ResourceFileEntry,
  type ResourceImpactReport,
  type ResourceMetadata,
  type ResourceRecord,
  type ResourceRelation,
  type ResourceType,
  type ResourceVersion,
  type SyncPolicy,
} from '@aivora/contracts';
import type { LocalRuntimeConfig } from '../config.js';
import type { LocalDatabase } from '../db/database.js';
import { isProbablyBinary, scanForSecrets, sha256Buffer } from '../security/security.js';
import { collectDirectoryFiles, createZipFromFiles, type ExtractedFile } from './zip.service.js';

export interface ParsedResourcePreview {
  type: ResourceType;
  slug: string;
  displayName: string;
  description: string;
  version: string;
  license: string;
  compatibility: string;
  author: string;
  tags: string[];
  classification: ResourceClassification;
  syncPolicy: SyncPolicy;
  metadata: ResourceMetadata;
  manifest: AivoraManifest | null;
  primaryFile: string;
  fileCount: number;
  totalBytes: number;
  embeddedCounts: {
    archetypes: number;
    rules: number;
    knowledge: number;
    workflows: number;
    mcp: number;
  };
  embeddedResources: EmbeddedResourceItem[];
  manifestHash: string;
  duplicates: DuplicateMatchInfo[];
  dependencies: {
    type: ResourceType;
    slug: string;
    versionRange: string;
    relationship: 'required' | 'recommended' | 'optional' | 'compatible' | 'related';
  }[];
  permissions: string[];
  errors: string[];
  warnings: string[];
  files: { relativePath: string; sizeBytes: number; embeddedType?: string }[];
}

const PRIMARY_FILE_MAP: Record<string, ResourceType> = {
  'SKILL.md': 'skill',
  'ARCHETYPE.md': 'archetype',
  'RULE.md': 'rule',
  'KNOWLEDGE.md': 'knowledge',
};

function guessMimeType(filePath: string, isBinary: boolean): string {
  const ext = extname(filePath).toLowerCase();
  if (ext === '.md' || ext === '.markdown') return 'text/markdown';
  if (ext === '.json') return 'application/json';
  if (ext === '.yaml' || ext === '.yml') return 'application/yaml';
  if (ext === '.ts' || ext === '.js' || ext === '.mjs') return 'text/javascript';
  if (ext === '.txt') return 'text/plain';
  return isBinary ? 'application/octet-stream' : 'text/plain';
}

function classifyEmbeddedPath(
  relativePath: string
): ResourceFileEntry['embeddedType'] | undefined {
  const lower = relativePath.toLowerCase();
  if (lower.startsWith('references/archetypes/') && lower.endsWith('.md')) return 'archetype';
  if (lower.startsWith('references/rules/') && lower.endsWith('.md')) return 'rule';
  if (lower.startsWith('references/knowledge/') && lower.endsWith('.md')) return 'knowledge';
  if (lower.startsWith('references/workflows/') && lower.endsWith('.md')) return 'workflow';
  if (lower === 'integrations/mcp.json' || lower.endsWith('/mcp.json')) return 'mcp';
  if (lower.startsWith('scripts/')) return 'script';
  if (lower.startsWith('assets/')) return 'asset';
  if (lower.startsWith('documentation/') || lower === 'readme.md' || lower === 'changelog.md') {
    return 'doc';
  }
  return undefined;
}

export function parseFrontmatter(markdown: string): {
  frontmatter: Record<string, unknown>;
  body: string;
  error?: string;
} {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, body: markdown };
  }
  try {
    const parsed = YAML.parse(match[1], { maxAliasCount: 20 });
    return {
      frontmatter: parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {},
      body: match[2],
    };
  } catch (err) {
    return {
      frontmatter: {},
      body: match[2],
      error: `Frontmatter YAML inválido: ${(err as Error).message}`,
    };
  }
}

function extractEmbeddedItemInfo(
  category: EmbeddedResourceItem['category'],
  relativePath: string,
  content: Buffer
): EmbeddedResourceItem {
  const fileBase = relativePath.split('/').pop() ?? relativePath;
  const derived = fileBase
    .replace(/\.(md|json)$/i, '')
    .split(/[-_]+/)
    .map((s) => (s ? s[0].toUpperCase() + s.slice(1) : ''))
    .join(' ');

  if (category === 'mcp') {
    return {
      category,
      name: 'Configuración MCP',
      description: 'Definición de servidores MCP incluidos en el recurso.',
      relativePath,
      sizeBytes: content.length,
      derivedName: true,
    };
  }

  const text = content.toString('utf8');
  const { frontmatter, body } = parseFrontmatter(text);
  let name = '';
  let derivedName = false;

  if (typeof frontmatter.name === 'string' && frontmatter.name.trim()) {
    name = frontmatter.name.trim();
  } else {
    const h1 = body.match(/^#\s+(.+)$/m);
    if (h1 && h1[1].trim()) {
      name = h1[1].trim().replace(/^(?:Arquetipo|Regla|Conocimiento|Workflow)\s*:\s*/i, '');
    } else {
      name = derived;
      derivedName = true;
    }
  }

  let description = '';
  if (typeof frontmatter.description === 'string' && frontmatter.description.trim()) {
    description = frontmatter.description.trim();
  } else {
    const lines = body
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('---') && !l.startsWith('```'));
    description = (lines[0] ?? '').replace(/^[-*]\s*/, '').replace(/\*\*/g, '').slice(0, 180);
  }

  return {
    category,
    name,
    description,
    relativePath,
    sizeBytes: content.length,
    derivedName,
  };
}

export class ResourceEngineService {
  constructor(
    private readonly db: LocalDatabase,
    private readonly config: LocalRuntimeConfig
  ) {}

  inspectFiles(
    files: ExtractedFile[],
    overrides?: {
      type?: ResourceType;
      displayName?: string;
      slug?: string;
      version?: string;
      organizationSyncPolicy?: SyncPolicy;
    }
  ): ParsedResourcePreview {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Locate primary file
    let primaryEntry: ExtractedFile | undefined;
    let detectedType: ResourceType | undefined = overrides?.type;

    for (const [fileName, type] of Object.entries(PRIMARY_FILE_MAP)) {
      const found = files.find((f) => f.relativePath === fileName);
      if (found) {
        primaryEntry = found;
        detectedType = detectedType ?? type;
        break;
      }
    }

    // Fallback: single .md file
    if (!primaryEntry && files.length === 1 && files[0].relativePath.toLowerCase().endsWith('.md')) {
      primaryEntry = files[0];
      detectedType = detectedType ?? 'knowledge';
    }

    if (!primaryEntry || !detectedType) {
      errors.push(
        'No se encontró un archivo principal válido (SKILL.md, ARCHETYPE.md, RULE.md o KNOWLEDGE.md).'
      );
      detectedType = detectedType ?? 'skill';
    }

    let frontmatter: Record<string, unknown> = {};
    if (primaryEntry) {
      const parsed = parseFrontmatter(primaryEntry.content.toString('utf8'));
      frontmatter = parsed.frontmatter;
      if (parsed.error) errors.push(parsed.error);
    }

    // Optional aivora.json
    let manifest: AivoraManifest | null = null;
    const manifestFile = files.find((f) => f.relativePath === 'aivora.json');
    if (manifestFile) {
      try {
        const parsed = JSON.parse(manifestFile.content.toString('utf8')) as AivoraManifest;
        if (parsed.schemaVersion !== '1.0') {
          warnings.push(`schemaVersion "${String(parsed.schemaVersion)}" no estándar; se espera "1.0".`);
        }
        manifest = parsed;
      } catch (err) {
        errors.push(`aivora.json inválido: ${(err as Error).message}`);
      }
    }

    const fmMeta =
      frontmatter.metadata && typeof frontmatter.metadata === 'object'
        ? (frontmatter.metadata as Record<string, unknown>)
        : {};

    const rawName =
      overrides?.slug ||
      (typeof frontmatter.name === 'string' && frontmatter.name.trim()) ||
      manifest?.id ||
      'recurso-sin-nombre';

    const slug = slugify(rawName);
    if (!isValidResourceSlug(slug)) {
      errors.push(`Nombre técnico inválido: "${rawName}". Debe ser minúsculas y guiones (1-64 caracteres).`);
    }

    const displayName =
      overrides?.displayName?.trim() ||
      manifest?.displayName ||
      slug
        .split('-')
        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
        .join(' ');

    const description =
      (typeof frontmatter.description === 'string' ? frontmatter.description.trim() : '') ||
      '';

    if (detectedType === 'skill' && !description) {
      warnings.push('Agent Skills spec recomienda declarar el campo "description" en el frontmatter de SKILL.md.');
    }

    const rawVersion =
      overrides?.version ||
      manifest?.version ||
      (typeof frontmatter.version === 'string' ? frontmatter.version : undefined) ||
      (typeof fmMeta.version === 'string' ? fmMeta.version : undefined) ||
      '1.0.0';

    const coercedVersion = semver.valid(rawVersion) ?? semver.valid(semver.coerce(rawVersion)) ?? '1.0.0';
    if (!semver.valid(rawVersion)) {
      warnings.push(`Versión "${rawVersion}" normalizada a SemVer "${coercedVersion}".`);
    }

    const embeddedCounts = {
      archetypes: 0,
      rules: 0,
      knowledge: 0,
      workflows: 0,
      mcp: 0,
    };

    let totalBytes = 0;
    const inspectedFiles: ParsedResourcePreview['files'] = [];
    const embeddedResources: EmbeddedResourceItem[] = [];

    for (const file of files) {
      totalBytes += file.content.length;
      const emb = classifyEmbeddedPath(file.relativePath);
      if (emb === 'archetype') {
        embeddedCounts.archetypes++;
        embeddedResources.push(extractEmbeddedItemInfo('archetype', file.relativePath, file.content));
      }
      if (emb === 'rule') {
        embeddedCounts.rules++;
        embeddedResources.push(extractEmbeddedItemInfo('rule', file.relativePath, file.content));
      }
      if (emb === 'knowledge') {
        embeddedCounts.knowledge++;
        embeddedResources.push(extractEmbeddedItemInfo('knowledge', file.relativePath, file.content));
      }
      if (emb === 'workflow') {
        embeddedCounts.workflows++;
        embeddedResources.push(extractEmbeddedItemInfo('workflow', file.relativePath, file.content));
      }
      if (emb === 'mcp') {
        embeddedCounts.mcp++;
        embeddedResources.push(extractEmbeddedItemInfo('mcp', file.relativePath, file.content));
      }

      if (emb === 'script') {
        warnings.push(`Script detectado (${file.relativePath}): no se ejecutará durante la importación.`);
      }

      if (!isProbablyBinary(file.content)) {
        const secretWarnings = scanForSecrets(file.content.toString('utf8'), file.relativePath);
        warnings.push(...secretWarnings);
      }

      inspectedFiles.push({
        relativePath: file.relativePath,
        sizeBytes: file.content.length,
        embeddedType: emb,
      });
    }

    const metadata: ResourceMetadata = {
      ...frontmatter,
      author:
        (typeof frontmatter.author === 'string' && frontmatter.author) ||
        (typeof fmMeta.author === 'string' && fmMeta.author) ||
        'local',
      license: (typeof frontmatter.license === 'string' && frontmatter.license) || 'UNSPECIFIED',
      compatibility:
        (typeof frontmatter.compatibility === 'string' && frontmatter.compatibility) || '',
      allowedTools:
        typeof frontmatter['allowed-tools'] === 'string'
          ? frontmatter['allowed-tools'].split(/\s+/).filter(Boolean)
          : undefined,
      archetypeMode:
        typeof frontmatter.mode === 'string'
          ? (frontmatter.mode as ResourceMetadata['archetypeMode'])
          : undefined,
      knowledgeKind:
        typeof frontmatter.kind === 'string'
          ? (frontmatter.kind as ResourceMetadata['knowledgeKind'])
          : undefined,
    };

    const orgPolicy = overrides?.organizationSyncPolicy ?? 'remote-authorized';
    const requestedSyncPolicy: SyncPolicy =
      orgPolicy === 'local-only' || manifest?.distribution?.syncPolicy === 'local-only'
        ? 'local-only'
        : 'remote-authorized';

    const classification: ResourceClassification =
      manifest?.distribution?.classification ?? 'private';

    const dependencies = (manifest?.dependencies ?? []).map((d) => ({
      type: d.type,
      slug: d.id,
      versionRange: d.version,
      relationship: d.relationship,
    }));

    const hashParts = [...files]
      .sort((a, b) => a.relativePath.localeCompare(b.relativePath))
      .map((f) => `${f.relativePath}:${sha256Buffer(f.content)}`);
    const manifestHash = sha256Buffer(hashParts.join('\n'));

    return {
      type: detectedType,
      slug,
      displayName,
      description,
      version: coercedVersion,
      license: metadata.license || 'UNSPECIFIED',
      compatibility: metadata.compatibility || '',
      author: metadata.author || 'local',
      tags: Array.isArray(manifest?.tags) ? manifest.tags : [],
      classification,
      syncPolicy: requestedSyncPolicy,
      metadata,
      manifest,
      primaryFile: primaryEntry?.relativePath ?? '',
      fileCount: files.length,
      totalBytes,
      embeddedCounts,
      embeddedResources,
      manifestHash,
      duplicates: [],
      dependencies,
      permissions: manifest?.permissions ?? [],
      errors,
      warnings,
      files: inspectedFiles,
    };
  }

  detectDuplicates(params: {
    organizationId: string;
    namespace?: string;
    type: ResourceType;
    slug: string;
    version: string;
    manifestHash: string;
  }): DuplicateMatchInfo[] {
    if (!this.db) return [];
    const ns = slugify(params.namespace || 'local');
    const matches: DuplicateMatchInfo[] = [];

    // 1. Check same org + type + slug (same or different namespace)
    const sameSlugRows = this.db.db
      .prepare(
        `SELECT r.id, r.display_name, r.namespace, r.slug, r.latest_version
         FROM resources r
         WHERE r.organization_id = ? AND r.type = ? AND r.slug = ?`
      )
      .all(params.organizationId, params.type, params.slug) as {
      id: string;
      display_name: string;
      namespace: string;
      slug: string;
      latest_version: string;
    }[];

    for (const row of sameSlugRows) {
      if (row.namespace !== ns) {
        matches.push({
          kind: 'same-slug-different-namespace',
          existingResourceId: row.id,
          existingDisplayName: row.display_name,
          existingNamespace: row.namespace,
          existingSlug: row.slug,
          existingVersion: row.latest_version,
          message: `Existe otro recurso "${row.display_name}" con el mismo slug en el namespace "${row.namespace}". Pueden coexistir sin colisión.`,
        });
        continue;
      }

      const verRow = this.db.db
        .prepare('SELECT version, manifest_hash FROM resource_versions WHERE resource_id = ? AND version = ?')
        .get(row.id, params.version) as { version: string; manifest_hash: string } | undefined;

      if (verRow) {
        if (verRow.manifest_hash === params.manifestHash) {
          matches.push({
            kind: 'idempotent-match',
            existingResourceId: row.id,
            existingDisplayName: row.display_name,
            existingNamespace: row.namespace,
            existingSlug: row.slug,
            existingVersion: verRow.version,
            message: `La versión v${verRow.version} de "${row.display_name}" ya existe con contenido idéntico (importación idempotente).`,
          });
        } else {
          matches.push({
            kind: 'immutable-conflict',
            existingResourceId: row.id,
            existingDisplayName: row.display_name,
            existingNamespace: row.namespace,
            existingSlug: row.slug,
            existingVersion: verRow.version,
            message: `Conflicto de inmutabilidad: "${row.display_name}" v${verRow.version} ya existe con contenido diferente. Incrementa la versión o usa otro namespace.`,
          });
        }
      } else {
        matches.push({
          kind: 'new-version-candidate',
          existingResourceId: row.id,
          existingDisplayName: row.display_name,
          existingNamespace: row.namespace,
          existingSlug: row.slug,
          existingVersion: row.latest_version,
          message: `Se registrará v${params.version} como nueva versión de "${row.display_name}" (actual: v${row.latest_version}).`,
        });
      }
    }

    // 2. Check exact content hash duplicates within the SAME org (privacy-preserving!)
    const hashRows = this.db.db
      .prepare(
        `SELECT r.id, r.display_name, r.namespace, r.slug, rv.version
         FROM resource_versions rv
         JOIN resources r ON r.id = rv.resource_id
         WHERE r.organization_id = ? AND rv.manifest_hash = ?
         LIMIT 5`
      )
      .all(params.organizationId, params.manifestHash) as {
      id: string;
      display_name: string;
      namespace: string;
      slug: string;
      version: string;
    }[];

    for (const hr of hashRows) {
      if (hr.slug === params.slug && hr.namespace === ns) continue;
      matches.push({
        kind: 'content-duplicate',
        existingResourceId: hr.id,
        existingDisplayName: hr.display_name,
        existingNamespace: hr.namespace,
        existingSlug: hr.slug,
        existingVersion: hr.version,
        message: `Contenido idéntico (SHA-256) al recurso existente "${hr.display_name}" (${hr.namespace}/${hr.slug} v${hr.version}). Considera reutilizarlo.`,
      });
    }

    return matches;
  }

  importResource(params: {
    organizationId: string;
    files: ExtractedFile[];
    provenance: string;
    namespace?: string;
    displayName?: string;
    slug?: string;
    version?: string;
    type?: ResourceType;
    syncPolicy?: SyncPolicy;
    classification?: ResourceClassification;
    changelog?: string;
    derivedFrom?: Record<string, unknown>;
    /** Preserve an explicit remote UUID during Pull/Recovery instead of generating a new one. */
    resourceId?: string;
    /** Skip enqueuing into sync_outbox (used during Pull/Recovery to prevent Push-Pull loops). */
    skipOutbox?: boolean;
    /** Remote revision number to persist when materializing from remote sync. */
    remoteRevision?: number;
  }): { resource: ResourceRecord; version: ResourceVersion; preview: ParsedResourcePreview } {
    const org = this.db.db
      .prepare('SELECT id, sync_policy FROM organizations WHERE id = ?')
      .get(params.organizationId) as { id: string; sync_policy: SyncPolicy } | undefined;

    if (!org) {
      throw new Error('Organización no encontrada.');
    }

    const preview = this.inspectFiles(params.files, {
      type: params.type,
      displayName: params.displayName,
      slug: params.slug,
      version: params.version,
      organizationSyncPolicy: org.sync_policy,
    });

    if (preview.errors.length > 0) {
      throw new Error(`Validación fallida: ${preview.errors.join(' | ')}`);
    }

    // Org local-only policy always overrides resource sync policy
    const effectiveSyncPolicy: SyncPolicy =
      org.sync_policy === 'local-only'
        ? 'local-only'
        : params.syncPolicy ?? preview.syncPolicy;

    const effectiveClassification: ResourceClassification =
      params.classification ?? preview.classification;

    const now = new Date().toISOString();

    const effectiveNamespace = slugify(params.namespace?.trim() || 'local');
    preview.duplicates = this.detectDuplicates({
      organizationId: params.organizationId,
      namespace: effectiveNamespace,
      type: preview.type,
      slug: preview.slug,
      version: preview.version,
      manifestHash: preview.manifestHash,
    });

    // Idempotent match: same org + namespace + type + slug + version + identical SHA-256
    // Still materialize missing files on disk if filesystem was damaged (repair scenario)
    const idemp = preview.duplicates.find((d) => d.kind === 'idempotent-match');
    if (idemp) {
      const versionDir = join(this.config.versionsDir, idemp.existingResourceId, idemp.existingVersion);
      mkdirSync(versionDir, { recursive: true });
      for (const file of params.files) {
        const hash = sha256Buffer(file.content);
        const objPath = join(this.config.objectsDir, hash);
        if (!existsSync(objPath)) writeFileSync(objPath, file.content);
        const snapPath = join(versionDir, file.relativePath);
        if (!existsSync(snapPath)) {
          mkdirSync(dirname(snapPath), { recursive: true });
          writeFileSync(snapPath, file.content);
        }
      }
      if (params.remoteRevision != null) {
        this.db.db
          .prepare('UPDATE resources SET revision = ?, remote_available = 1, updated_at = ? WHERE id = ?')
          .run(params.remoteRevision, now, idemp.existingResourceId);
      }
      return {
        resource: this.getResourceById(idemp.existingResourceId)!,
        version: this.getVersion(idemp.existingResourceId, idemp.existingVersion)!,
        preview,
      };
    }

    const existingById = params.resourceId
      ? (this.db.db
          .prepare('SELECT id, latest_version FROM resources WHERE id = ?')
          .get(params.resourceId) as { id: string; latest_version: string } | undefined)
      : undefined;

    const existing =
      existingById ??
      (this.db.db
        .prepare(
          'SELECT id, latest_version FROM resources WHERE organization_id = ? AND namespace = ? AND type = ? AND slug = ?'
        )
        .get(params.organizationId, effectiveNamespace, preview.type, preview.slug) as
        | { id: string; latest_version: string }
        | undefined);

    const resourceId = existing?.id ?? params.resourceId ?? randomUUID();

    // Check immutability: same resource + version cannot be overwritten silently
    if (existing) {
      const dupVer = this.db.db
        .prepare('SELECT id FROM resource_versions WHERE resource_id = ? AND version = ?')
        .get(resourceId, preview.version);
      if (dupVer) {
        throw new Error(
          `La versión ${preview.version} de "${preview.slug}" ya existe y es inmutable. Incrementa la versión para publicar una nueva.`
        );
      }
    }

    // Write CAS objects + immutable version snapshot on disk
    const versionDir = join(this.config.versionsDir, resourceId, preview.version);
    mkdirSync(versionDir, { recursive: true });

    const manifestHashParts: string[] = [];
    const preparedFiles: {
      relativePath: string;
      sha256: string;
      sizeBytes: number;
      mimeType: string;
      isBinary: number;
      embeddedType: string | null;
    }[] = [];

    for (const file of [...params.files].sort((a, b) => a.relativePath.localeCompare(b.relativePath))) {
      const hash = sha256Buffer(file.content);
      const objPath = join(this.config.objectsDir, hash);
      if (!existsSync(objPath)) {
        writeFileSync(objPath, file.content);
      }

      const snapPath = join(versionDir, file.relativePath);
      mkdirSync(dirname(snapPath), { recursive: true });
      writeFileSync(snapPath, file.content);

      const bin = isProbablyBinary(file.content);
      manifestHashParts.push(`${file.relativePath}:${hash}`);
      preparedFiles.push({
        relativePath: file.relativePath,
        sha256: hash,
        sizeBytes: file.content.length,
        mimeType: guessMimeType(file.relativePath, bin),
        isBinary: bin ? 1 : 0,
        embeddedType: classifyEmbeddedPath(file.relativePath) ?? null,
      });
    }

    const manifestHash = sha256Buffer(manifestHashParts.join('\n'));
    const versionId = randomUUID();

    if (!existing) {
      this.db.db
        .prepare(
          `INSERT INTO resources (
            id, type, namespace, slug, display_name, description, organization_id,
            latest_version, tags_json, provenance, license, compatibility,
            classification, sync_policy, status, metadata_json, embedded_counts_json,
            derived_from_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`
        )
        .run(
          resourceId,
          preview.type,
          effectiveNamespace,
          preview.slug,
          preview.displayName,
          preview.description,
          params.organizationId,
          preview.version,
          JSON.stringify(preview.tags),
          params.provenance,
          preview.license,
          preview.compatibility,
          effectiveClassification,
          effectiveSyncPolicy,
          JSON.stringify(preview.metadata),
          JSON.stringify(preview.embeddedCounts),
          params.derivedFrom ? JSON.stringify(params.derivedFrom) : null,
          now,
          now
        );
    } else {
      const nextLatest = semver.gt(preview.version, existing.latest_version)
        ? preview.version
        : existing.latest_version;
      this.db.db
        .prepare(
          `UPDATE resources SET
            display_name = ?, description = ?, latest_version = ?, tags_json = ?,
            license = ?, compatibility = ?, classification = ?, sync_policy = ?,
            metadata_json = ?, embedded_counts_json = ?, revision = revision + 1, updated_at = ?
          WHERE id = ?`
        )
        .run(
          preview.displayName,
          preview.description,
          nextLatest,
          JSON.stringify(preview.tags),
          preview.license,
          preview.compatibility,
          effectiveClassification,
          effectiveSyncPolicy,
          JSON.stringify(preview.metadata),
          JSON.stringify(preview.embeddedCounts),
          now,
          resourceId
        );
    }

    this.db.db
      .prepare(
        `INSERT INTO resource_versions (
          id, resource_id, version, base_version, author, provenance, changelog,
          manifest_hash, file_count, total_bytes, classification, sync_policy,
          status, published_remotely, metadata_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 0, ?, ?)`
      )
      .run(
        versionId,
        resourceId,
        preview.version,
        existing?.latest_version ?? null,
        preview.author,
        params.provenance,
        params.changelog ?? (existing ? `Actualización a v${preview.version}` : 'Importación inicial'),
        manifestHash,
        preparedFiles.length,
        preview.totalBytes,
        effectiveClassification,
        effectiveSyncPolicy,
        JSON.stringify(preview.metadata),
        now
      );

    const insertFile = this.db.db.prepare(
      `INSERT INTO resource_version_files (
        id, version_id, relative_path, sha256, size_bytes, mime_type, is_binary, embedded_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const f of preparedFiles) {
      insertFile.run(
        randomUUID(),
        versionId,
        f.relativePath,
        f.sha256,
        f.sizeBytes,
        f.mimeType,
        f.isBinary,
        f.embeddedType
      );
    }

    // Record relations (external dependencies + embedded)
    const insertRel = this.db.db.prepare(
      `INSERT INTO resource_relations (
        id, source_resource_id, source_version, target_resource_id, target_slug,
        target_type, version_range, relationship, embedded_path
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const dep of preview.dependencies) {
      const target = this.db.db
        .prepare(
          `SELECT id FROM resources
           WHERE (organization_id = ? OR organization_id IN (SELECT id FROM organizations WHERE kind = 'global-library'))
             AND type = ? AND slug = ?
           LIMIT 1`
        )
        .get(params.organizationId, dep.type, dep.slug) as { id: string } | undefined;

      insertRel.run(
        randomUUID(),
        resourceId,
        preview.version,
        target?.id ?? null,
        dep.slug,
        dep.type,
        dep.versionRange,
        dep.relationship,
        null
      );
    }

    // Back-resolve any previously unresolved relations pointing to this new resource
    this.db.db
      .prepare(
        `UPDATE resource_relations
         SET target_resource_id = ?
         WHERE target_resource_id IS NULL AND target_type = ? AND target_slug = ?`
      )
      .run(resourceId, preview.type, preview.slug);

    // Auto-register MCP definitions if integrations/mcp.json exists (unauthorized by default)
    const mcpFile = params.files.find(
      (f) => f.relativePath.toLowerCase() === 'integrations/mcp.json'
    );
    if (mcpFile) {
      try {
        const parsedMcp = JSON.parse(mcpFile.content.toString('utf8')) as {
          mcpServers?: Record<string, { transport?: string; command?: string; args?: string[]; url?: string }>;
        };
        if (parsedMcp.mcpServers) {
          for (const [name, cfg] of Object.entries(parsedMcp.mcpServers)) {
            const existsMcp = this.db.db
              .prepare('SELECT id FROM mcp_servers WHERE organization_id = ? AND name = ?')
              .get(params.organizationId, name);
            if (!existsMcp) {
              this.db.db
                .prepare(
                  `INSERT INTO mcp_servers (
                    id, name, organization_id, resource_id, transport, command, args_json, url,
                    env_keys_json, authorized, status, target_agents_json, created_at, updated_at
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', 0, 'defined', '[]', ?, ?)`
                )
                .run(
                  randomUUID(),
                  name,
                  params.organizationId,
                  resourceId,
                  cfg.transport ?? (cfg.url ? 'http' : 'stdio'),
                  cfg.command ?? null,
                  JSON.stringify(cfg.args ?? []),
                  cfg.url ?? null,
                  now,
                  now
                );
            }
          }
        }
      } catch {
        // ignore invalid mcp json during auto-discovery
      }
    }

    // Queue outbox ONLY if remote-authorized and not skipped (prevents Push-Pull loops)
    if (effectiveSyncPolicy === 'remote-authorized' && !params.skipOutbox) {
      this.enqueueOutbox('resource', resourceId, 'upsert', {
        resourceId,
        version: preview.version,
        slug: preview.slug,
        type: preview.type,
      });
    }

    if (params.remoteRevision != null) {
      this.db.db
        .prepare('UPDATE resources SET revision = ?, remote_available = 1 WHERE id = ?')
        .run(params.remoteRevision, resourceId);
    }

    this.db.logOperation(
      'resource.import',
      'completed',
      `Recurso ${preview.displayName} (${preview.type}) v${preview.version} registrado`,
      resourceId,
      { provenance: params.provenance, fileCount: preparedFiles.length }
    );

    const resource = this.getResourceById(resourceId)!;
    const version = this.getVersion(resourceId, preview.version)!;
    return { resource, version, preview };
  }

  updateResourceSyncPolicy(resourceId: string, syncPolicy: SyncPolicy): ResourceRecord {
    const resource = this.getResourceById(resourceId);
    if (!resource) {
      throw new Error('Recurso no encontrado.');
    }

    const org = this.db.db
      .prepare('SELECT id, kind, sync_policy FROM organizations WHERE id = ?')
      .get(resource.organizationId) as { id: string; kind: string; sync_policy: SyncPolicy } | undefined;

    if (syncPolicy === 'remote-authorized' && (org?.kind === 'enterprise' || org?.sync_policy === 'local-only')) {
      throw new Error(
        'La organización actual está configurada como solo local (o empresarial). Cambia primero la política de la organización para autorizar sincronización remota.'
      );
    }

    const now = new Date().toISOString();
    this.db.db
      .prepare('UPDATE resources SET sync_policy = ?, revision = revision + 1, updated_at = ? WHERE id = ?')
      .run(syncPolicy, now, resourceId);
    this.db.db
      .prepare('UPDATE resource_versions SET sync_policy = ? WHERE resource_id = ?')
      .run(syncPolicy, resourceId);

    if (syncPolicy === 'remote-authorized') {
      this.enqueueOutbox('resource', resourceId, 'upsert', {
        resourceId,
        version: resource.latestVersion,
        slug: resource.slug,
        type: resource.type,
      });
    } else {
      this.db.db
        .prepare("DELETE FROM sync_outbox WHERE entity_type = 'resource' AND entity_id = ? AND status = 'pending'")
        .run(resourceId);
    }

    this.db.logOperation(
      'resource.sync-policy',
      'completed',
      `Política de sincronización de ${resource.displayName} actualizada a ${syncPolicy}`,
      resourceId,
      { syncPolicy }
    );

    return this.getResourceById(resourceId)!;
  }

  enqueueOutbox(
    entityType: 'organization' | 'resource' | 'resource_version',
    entityId: string,
    action: 'upsert' | 'delete',
    payload: Record<string, unknown>,
    baseRevision = 0
  ): void {
    this.db.db
      .prepare(
        `INSERT INTO sync_outbox (operation_id, entity_type, entity_id, action, base_revision, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        randomUUID(),
        entityType,
        entityId,
        action,
        baseRevision,
        JSON.stringify(payload),
        new Date().toISOString()
      );
  }

  listResources(filters?: {
    organizationId?: string;
    type?: ResourceType;
    query?: string;
  }): ResourceRecord[] {
    const clauses: string[] = [];
    const args: (string | number)[] = [];

    if (filters?.organizationId) {
      clauses.push(
        `(r.organization_id = ? OR r.organization_id IN (SELECT id FROM organizations WHERE kind = 'global-library'))`
      );
      args.push(filters.organizationId);
    }
    if (filters?.type) {
      clauses.push('r.type = ?');
      args.push(filters.type);
    }
    if (filters?.query?.trim()) {
      clauses.push('(r.display_name LIKE ? OR r.slug LIKE ? OR r.description LIKE ? OR r.tags_json LIKE ?)');
      const q = `%${filters.query.trim()}%`;
      args.push(q, q, q, q);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db.db
      .prepare(
        `SELECT r.*,
          (SELECT COUNT(*) FROM installations i WHERE i.resource_id = r.id) AS installation_count,
          (SELECT COUNT(*) FROM working_copies w WHERE w.resource_id = r.id AND w.status != 'clean') AS dirty_wc_count
         FROM resources r
         ${where}
         ORDER BY r.updated_at DESC`
      )
      .all(...args) as Record<string, unknown>[];

    return rows.map((row) => this.mapResourceRow(row));
  }

  getResourceById(id: string): ResourceRecord | null {
    const row = this.db.db
      .prepare(
        `SELECT r.*,
          (SELECT COUNT(*) FROM installations i WHERE i.resource_id = r.id) AS installation_count,
          (SELECT COUNT(*) FROM working_copies w WHERE w.resource_id = r.id AND w.status != 'clean') AS dirty_wc_count
         FROM resources r WHERE r.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.mapResourceRow(row) : null;
  }

  listVersions(resourceId: string): ResourceVersion[] {
    const rows = this.db.db
      .prepare('SELECT * FROM resource_versions WHERE resource_id = ? ORDER BY created_at DESC')
      .all(resourceId) as Record<string, unknown>[];
    return rows.map((r) => this.mapVersionRow(r));
  }

  getVersion(resourceId: string, version: string): ResourceVersion | null {
    const row = this.db.db
      .prepare('SELECT * FROM resource_versions WHERE resource_id = ? AND version = ?')
      .get(resourceId, version) as Record<string, unknown> | undefined;
    return row ? this.mapVersionRow(row) : null;
  }

  listVersionFiles(resourceId: string, version: string): ResourceFileEntry[] {
    const ver = this.getVersion(resourceId, version);
    if (!ver) return [];
    const rows = this.db.db
      .prepare('SELECT * FROM resource_version_files WHERE version_id = ? ORDER BY relative_path ASC')
      .all(ver.id) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      versionId: String(r.version_id),
      relativePath: String(r.relative_path),
      sha256: String(r.sha256),
      sizeBytes: Number(r.size_bytes),
      mimeType: String(r.mime_type),
      isBinary: Boolean(r.is_binary),
      embeddedType: (r.embedded_type as ResourceFileEntry['embeddedType']) ?? undefined,
    }));
  }

  getEmbeddedResourcesForVersion(resourceId: string, version: string): EmbeddedResourceItem[] {
    const files = this.listVersionFiles(resourceId, version);
    const items: EmbeddedResourceItem[] = [];
    for (const f of files) {
      if (
        f.embeddedType === 'archetype' ||
        f.embeddedType === 'rule' ||
        f.embeddedType === 'knowledge' ||
        f.embeddedType === 'workflow' ||
        f.embeddedType === 'mcp'
      ) {
        const objPath = join(this.config.objectsDir, f.sha256);
        if (existsSync(objPath)) {
          items.push(extractEmbeddedItemInfo(f.embeddedType, f.relativePath, readFileSync(objPath)));
        }
      }
    }
    return items;
  }

  readVersionFileContent(resourceId: string, version: string, relativePath: string): { content: string; isBinary: boolean; sha256: string } | null {
    const ver = this.getVersion(resourceId, version);
    if (!ver) return null;
    const fileRow = this.db.db
      .prepare('SELECT sha256, is_binary FROM resource_version_files WHERE version_id = ? AND relative_path = ?')
      .get(ver.id, relativePath) as { sha256: string; is_binary: number } | undefined;
    if (!fileRow) return null;

    const objPath = join(this.config.objectsDir, fileRow.sha256);
    if (!existsSync(objPath)) return null;
    const buf = readFileSync(objPath);
    return {
      content: fileRow.is_binary ? buf.toString('base64') : buf.toString('utf8'),
      isBinary: Boolean(fileRow.is_binary),
      sha256: fileRow.sha256,
    };
  }

  getRelations(resourceId: string): { outgoing: ResourceRelation[]; incoming: ResourceRelation[] } {
    const outRows = this.db.db
      .prepare(
        `SELECT rel.*, t.display_name AS target_display_name, t.latest_version AS target_latest_version
         FROM resource_relations rel
         LEFT JOIN resources t ON t.id = rel.target_resource_id
         WHERE rel.source_resource_id = ?`
      )
      .all(resourceId) as Record<string, unknown>[];

    const inRows = this.db.db
      .prepare(
        `SELECT rel.*, s.display_name AS source_display_name, s.latest_version AS source_latest_version, s.slug AS source_slug, s.type AS source_type
         FROM resource_relations rel
         JOIN resources s ON s.id = rel.source_resource_id
         WHERE rel.target_resource_id = ?`
      )
      .all(resourceId) as Record<string, unknown>[];

    return {
      outgoing: outRows.map((r) => ({
        id: String(r.id),
        sourceResourceId: String(r.source_resource_id),
        sourceVersion: String(r.source_version),
        targetResourceId: r.target_resource_id ? String(r.target_resource_id) : null,
        targetSlug: String(r.target_slug),
        targetType: r.target_type as ResourceType,
        versionRange: String(r.version_range),
        relationship: r.relationship as ResourceRelation['relationship'],
        embeddedPath: r.embedded_path ? String(r.embedded_path) : null,
        resolved: Boolean(r.target_resource_id),
        targetDisplayName: r.target_display_name ? String(r.target_display_name) : undefined,
        targetLatestVersion: r.target_latest_version ? String(r.target_latest_version) : undefined,
      })),
      incoming: inRows.map((r) => ({
        id: String(r.id),
        sourceResourceId: String(r.source_resource_id),
        sourceVersion: String(r.source_version),
        targetResourceId: r.target_resource_id ? String(r.target_resource_id) : null,
        targetSlug: String(r.source_slug),
        targetType: r.source_type as ResourceType,
        versionRange: String(r.version_range),
        relationship: r.relationship as ResourceRelation['relationship'],
        embeddedPath: null,
        resolved: true,
        targetDisplayName: String(r.source_display_name),
        targetLatestVersion: String(r.source_latest_version),
      })),
    };
  }

  async exportResourceZip(resourceId: string, version?: string): Promise<{ filename: string; buffer: Buffer }> {
    const resource = this.getResourceById(resourceId);
    if (!resource) throw new Error('Recurso no encontrado.');
    const targetVer = version || resource.latestVersion;
    const files = this.listVersionFiles(resourceId, targetVer);
    const extracted: ExtractedFile[] = [];
    for (const f of files) {
      const objPath = join(this.config.objectsDir, f.sha256);
      if (existsSync(objPath)) {
        extracted.push({
          relativePath: `${resource.slug}/${f.relativePath}`,
          content: readFileSync(objPath),
        });
      }
    }
    const buffer = await createZipFromFiles(extracted);
    return { filename: `${resource.slug}-${targetVer}.zip`, buffer };
  }

  async exportCdkZip(): Promise<{ filename: string; buffer: Buffer }> {
    const cdkDir = join(this.config.repoRoot, 'content-development-kit');
    if (!existsSync(cdkDir)) {
      throw new Error('No se encontró el directorio content-development-kit en el repositorio.');
    }
    const files = collectDirectoryFiles(cdkDir);
    const buffer = await createZipFromFiles(
      files.map((f) => ({ relativePath: `aivora-cdk/${f.relativePath}`, content: f.content }))
    );
    return { filename: 'aivora-content-development-kit.zip', buffer };
  }

  loadSyntheticExamples(organizationId: string): { imported: ResourceRecord[]; skipped: string[] } {
    const examplesDir = join(this.config.repoRoot, 'content-development-kit', 'examples');
    if (!existsSync(examplesDir)) {
      throw new Error('No se encontraron los ejemplos sintéticos en content-development-kit/examples.');
    }

    // Order: independent resources first so skills resolve their dependencies cleanly!
    const ordered = [
      'software-architect',
      'qa-engineer',
      'ui-ux-designer',
      'reuse-first',
      'angular-knowledge',
      'feature-builder',
      'code-review',
    ];

    const imported: ResourceRecord[] = [];
    const skipped: string[] = [];

    for (const folder of ordered) {
      const dir = join(examplesDir, folder);
      if (!existsSync(dir)) continue;
      try {
        const files = collectDirectoryFiles(dir);
        const res = this.importResource({
          organizationId,
          files,
          provenance: 'aivora-synthetic-examples',
        });
        imported.push(res.resource);
      } catch (err) {
        skipped.push(`${folder}: ${(err as Error).message}`);
      }
    }

    return { imported, skipped };
  }

  extractEmbeddedResource(params: {
    sourceResourceId: string;
    sourceVersion?: string;
    relativePath: string;
    organizationId?: string;
    namespace?: string;
    displayName?: string;
    slug?: string;
    version?: string;
  }): { resource: ResourceRecord; version: ResourceVersion } {
    const source = this.getResourceById(params.sourceResourceId);
    if (!source) throw new Error('Recurso origen no encontrado.');

    const srcVer = params.sourceVersion || source.latestVersion;
    const files = this.listVersionFiles(source.id, srcVer);
    const targetFile = files.find((f) => f.relativePath === params.relativePath);
    if (!targetFile) throw new Error(`Archivo embebido no encontrado: ${params.relativePath}`);

    const targetType = targetFile.embeddedType;
    if (targetType !== 'archetype' && targetType !== 'rule' && targetType !== 'knowledge') {
      throw new Error('Solo se pueden extraer arquetipos, reglas o conocimiento como recursos independientes.');
    }

    const objPath = join(this.config.objectsDir, targetFile.sha256);
    const rawContent = readFileSync(objPath, 'utf8');
    const info = extractEmbeddedItemInfo(targetType, targetFile.relativePath, Buffer.from(rawContent, 'utf8'));

    const primaryFileName =
      targetType === 'archetype'
        ? 'ARCHETYPE.md'
        : targetType === 'rule'
          ? 'RULE.md'
          : 'KNOWLEDGE.md';

    const extractedSlug = slugify(params.slug?.trim() || info.name);
    const extractedDisplayName = params.displayName?.trim() || info.name;
    const extractedVersion = params.version?.trim() || '1.0.0';

    // Ensure valid frontmatter exists on the extracted independent resource
    const hasFrontmatter = rawContent.startsWith('---\n') || rawContent.startsWith('---\r\n');
    const finalMarkdown = hasFrontmatter
      ? rawContent
      : [
          '---',
          `name: ${extractedSlug}`,
          `description: ${JSON.stringify(info.description || extractedDisplayName)}`,
          `version: "${extractedVersion}"`,
          `license: ${source.license}`,
          `source: extracted-from:${source.slug}@${srcVer}`,
          '---',
          '',
          rawContent,
        ].join('\n');

    const derivedFrom = {
      sourceResourceId: source.id,
      sourceSlug: source.slug,
      sourceVersion: srcVer,
      sourceFile: targetFile.relativePath,
      originalSha256: targetFile.sha256,
      extractedAt: new Date().toISOString(),
    };

    const result = this.importResource({
      organizationId: params.organizationId || source.organizationId,
      namespace: params.namespace || source.slug,
      type: targetType,
      slug: extractedSlug,
      displayName: extractedDisplayName,
      version: extractedVersion,
      // Preserve source privacy restrictions — never auto-escalate!
      classification: source.classification,
      syncPolicy: source.syncPolicy,
      provenance: `extracted:${source.slug}@${srcVer}:${targetFile.relativePath}`,
      changelog: `Extraído como recurso independiente desde ${source.displayName} v${srcVer}`,
      derivedFrom,
      files: [{ relativePath: primaryFileName, content: Buffer.from(finalMarkdown, 'utf8') }],
    });

    this.db.logOperation(
      'resource.extract',
      'completed',
      `"${extractedDisplayName}" extraído como ${targetType} independiente desde ${source.displayName} v${srcVer}`,
      result.resource.id,
      derivedFrom
    );

    return { resource: result.resource, version: result.version };
  }

  getResourceImpact(resourceId: string): ResourceImpactReport {
    const res = this.getResourceById(resourceId);
    if (!res) throw new Error('Recurso no encontrado.');

    const { incoming } = this.getRelations(resourceId);
    const dependentResources = incoming.map((r) => ({
      id: r.sourceResourceId,
      displayName: r.targetDisplayName || r.targetSlug,
      slug: r.targetSlug,
      type: r.targetType,
    }));

    const instRows = this.db.db
      .prepare(
        `SELECT i.agent_id, p.name AS project_name
         FROM installations i
         LEFT JOIN projects p ON p.id = i.project_id
         WHERE i.resource_id = ?`
      )
      .all(resourceId) as { agent_id: string; project_name: string | null }[];

    const projectsAffected = [...new Set(instRows.map((r) => r.project_name || 'Global'))];
    const agentsAffected = [...new Set(instRows.map((r) => r.agent_id))];

    const canDeleteSafely = instRows.length === 0 && dependentResources.length === 0;
    const blockReason =
      instRows.length > 0
        ? `Tiene ${instRows.length} instalación(es) activa(s). Desinstálalas primero.`
        : dependentResources.length > 0
          ? `Es referenciado por ${dependentResources.length} recurso(s) dependiente(s).`
          : null;

    return {
      resourceId,
      dependentResources,
      installationsCount: instRows.length,
      projectsAffected,
      agentsAffected,
      canDeleteSafely,
      blockReason,
    };
  }

  deleteResource(resourceId: string): void {
    const res = this.getResourceById(resourceId);
    if (!res) throw new Error('Recurso no encontrado.');
    const instCount = (
      this.db.db
        .prepare('SELECT COUNT(*) as c FROM installations WHERE resource_id = ?')
        .get(resourceId) as { c: number }
    ).c;
    if (instCount > 0) {
      throw new Error(
        `No se puede eliminar "${res.displayName}" porque tiene ${instCount} instalación(es) activa(s). Desinstálalas primero.`
      );
    }
    this.db.db.prepare('DELETE FROM resources WHERE id = ?').run(resourceId);
    this.db.logOperation('resource.delete', 'completed', `Recurso ${res.displayName} eliminado`, resourceId);
  }

  getVersionFilesWithContent(resourceId: string, version: string): ExtractedFile[] {
    const ver = this.getVersion(resourceId, version);
    if (!ver) {
      throw new Error(`Versión ${version} no encontrada para el recurso ${resourceId}.`);
    }
    const entries = this.db.db
      .prepare('SELECT relative_path, sha256 FROM resource_version_files WHERE version_id = ? ORDER BY relative_path ASC')
      .all(ver.id) as { relative_path: string; sha256: string }[];
    const versionDir = join(this.config.versionsDir, resourceId, version);
    const result: ExtractedFile[] = [];

    for (const entry of entries) {
      const snapPath = join(versionDir, entry.relative_path);
      const objPath = join(this.config.objectsDir, entry.sha256);
      if (existsSync(snapPath)) {
        result.push({ relativePath: entry.relative_path, content: readFileSync(snapPath) });
      } else if (existsSync(objPath)) {
        result.push({ relativePath: entry.relative_path, content: readFileSync(objPath) });
      } else {
        throw new Error(
          `Archivo local faltante para ${resourceId}@${version}: ${entry.relative_path}`
        );
      }
    }
    return result;
  }

  verifyLocalResourceIntegrity(resourceId: string): {
    hasSqliteRecord: boolean;
    hasVersionRecord: boolean;
    version: string | null;
    expectedFiles: number;
    presentFiles: number;
    missingFiles: string[];
    corruptedFiles: string[];
    integrityVerified: boolean;
    totalLocalBytes: number;
  } {
    const res = this.getResourceById(resourceId);
    if (!res) {
      return {
        hasSqliteRecord: false,
        hasVersionRecord: false,
        version: null,
        expectedFiles: 0,
        presentFiles: 0,
        missingFiles: [],
        corruptedFiles: [],
        integrityVerified: false,
        totalLocalBytes: 0,
      };
    }

    const ver = this.getVersion(resourceId, res.latestVersion);
    if (!ver) {
      return {
        hasSqliteRecord: true,
        hasVersionRecord: false,
        version: res.latestVersion,
        expectedFiles: 0,
        presentFiles: 0,
        missingFiles: [],
        corruptedFiles: [],
        integrityVerified: false,
        totalLocalBytes: 0,
      };
    }

    const entries = this.db.db
      .prepare('SELECT relative_path, sha256 FROM resource_version_files WHERE version_id = ? ORDER BY relative_path ASC')
      .all(ver.id) as { relative_path: string; sha256: string }[];
    const versionDir = join(this.config.versionsDir, resourceId, res.latestVersion);
    const missingFiles: string[] = [];
    const corruptedFiles: string[] = [];
    let presentFiles = 0;
    let totalLocalBytes = 0;

    for (const entry of entries) {
      const snapPath = join(versionDir, entry.relative_path);
      if (!existsSync(snapPath)) {
        missingFiles.push(entry.relative_path);
        continue;
      }
      const buf = readFileSync(snapPath);
      totalLocalBytes += buf.length;
      const actualHash = sha256Buffer(buf);
      if (actualHash !== entry.sha256) {
        corruptedFiles.push(entry.relative_path);
      } else {
        presentFiles++;
      }
    }

    return {
      hasSqliteRecord: true,
      hasVersionRecord: true,
      version: res.latestVersion,
      expectedFiles: entries.length,
      presentFiles,
      missingFiles,
      corruptedFiles,
      integrityVerified:
        entries.length > 0 && missingFiles.length === 0 && corruptedFiles.length === 0,
      totalLocalBytes,
    };
  }

  scanUnregisteredLocalDirs(): { resourceId: string; versions: string[]; path: string }[] {
    if (!existsSync(this.config.versionsDir)) return [];
    const registeredIds = new Set<string>(
      (this.db.db.prepare('SELECT id FROM resources').all() as { id: string }[]).map((r) => r.id)
    );
    const orphanDirs: { resourceId: string; versions: string[]; path: string }[] = [];
    for (const entry of readdirSync(this.config.versionsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (!registeredIds.has(entry.name)) {
        const resPath = join(this.config.versionsDir, entry.name);
        const versions = readdirSync(resPath, { withFileTypes: true })
          .filter((v) => v.isDirectory())
          .map((v) => v.name);
        if (versions.length > 0) {
          orphanDirs.push({ resourceId: entry.name, versions, path: resPath });
        }
      }
    }
    return orphanDirs;
  }

  private mapResourceRow(row: Record<string, unknown>): ResourceRecord {
    const embeddedRaw = JSON.parse(String(row.embedded_counts_json || '{}')) as Record<string, number>;
    return {
      id: String(row.id),
      type: row.type as ResourceType,
      namespace: String(row.namespace),
      slug: String(row.slug),
      displayName: String(row.display_name),
      description: String(row.description),
      organizationId: String(row.organization_id),
      latestVersion: String(row.latest_version),
      tags: JSON.parse(String(row.tags_json || '[]')),
      provenance: String(row.provenance),
      license: String(row.license),
      compatibility: String(row.compatibility),
      classification: row.classification as ResourceClassification,
      syncPolicy: row.sync_policy as SyncPolicy,
      status: row.status as ResourceRecord['status'],
      metadata: JSON.parse(String(row.metadata_json || '{}')),
      embeddedCounts: {
        archetypes: embeddedRaw.archetypes ?? 0,
        rules: embeddedRaw.rules ?? 0,
        knowledge: embeddedRaw.knowledge ?? 0,
        workflows: embeddedRaw.workflows ?? 0,
        mcp: embeddedRaw.mcp ?? 0,
      },
      hasLocalChanges: Number(row.dirty_wc_count ?? 0) > 0,
      remoteAvailable: Boolean(row.remote_available),
      updateAvailable: Boolean(row.update_available),
      installationCount: Number(row.installation_count ?? 0),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  private mapVersionRow(row: Record<string, unknown>): ResourceVersion {
    return {
      id: String(row.id),
      resourceId: String(row.resource_id),
      version: String(row.version),
      baseVersion: row.base_version ? String(row.base_version) : null,
      author: String(row.author),
      provenance: String(row.provenance),
      changelog: String(row.changelog),
      manifestHash: String(row.manifest_hash),
      fileCount: Number(row.file_count),
      totalBytes: Number(row.total_bytes),
      classification: row.classification as ResourceClassification,
      syncPolicy: row.sync_policy as SyncPolicy,
      status: row.status as ResourceVersion['status'],
      publishedRemotely: Boolean(row.published_remotely),
      metadata: JSON.parse(String(row.metadata_json || '{}')),
      createdAt: String(row.created_at),
    };
  }
}
