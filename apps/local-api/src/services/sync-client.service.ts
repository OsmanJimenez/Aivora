import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { hostname } from 'node:os';
import { join } from 'node:path';
import {
  AIVORA_SYNC_PROTOCOL_VERSION,
  SYNC_LIMITS,
  type AuthSession,
  type OutboxStatus,
  type RemoteArchiveUploadResponse,
  type RemoteCatalogEntry,
  type RemoteCatalogResponse,
  type RemoteOrganizationSummary,
  type RemoteStorageOverview,
  type ResourceConsistencyState,
  type ResourceDiagnosticReport,
  type SanitizedAuthSession,
  type StorageOverview,
  type SyncErrorCode,
  type SyncSessionCounters,
  type SyncSessionItem,
  type SyncSessionRecord,
  type SyncSessionStatus,
  type SyncStatusOverview,
} from '@aivora/contracts';
import type { LocalRuntimeConfig } from '../config.js';
import type { LocalDatabase } from '../db/database.js';
import { sha256Buffer } from '../security/security.js';
import type { ObservabilityService } from './observability.service.js';
import type { ResourceEngineService } from './resource-engine.service.js';
import { collectDirectoryFiles, createZipFromFiles, extractZipSafely } from './zip.service.js';

function getDirBytes(dir: string): number {
  if (!existsSync(dir)) return 0;
  let total = 0;
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isFile()) total += statSync(full).size;
      else if (entry.isDirectory()) total += getDirBytes(full);
    }
  } catch {
    // ignore
  }
  return total;
}

function classifyNetworkError(err: unknown): { code: SyncErrorCode; message: string; action: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const cause =
    err instanceof Error && 'cause' in err && err.cause instanceof Error ? err.cause.message : '';
  const combined = `${raw} ${cause}`.toLowerCase();

  if (combined.includes('enotfound') || combined.includes('eai_again') || combined.includes('dns')) {
    return {
      code: 'DNS_RESOLUTION_FAILED',
      message: 'No se pudo resolver el dominio remoto de sincronización.',
      action: 'Verifica tu conexión a Internet y la URL del servidor remoto en Configuración.',
    };
  }
  if (combined.includes('cert') || combined.includes('tls') || combined.includes('ssl') || combined.includes('self_signed')) {
    return {
      code: 'TLS_CERTIFICATE_UNTRUSTED',
      message: 'Error de validación del certificado TLS.',
      action: 'Verifica que el certificado del proxy corporativo esté instalado en el almacén de confianza del sistema operativo.',
    };
  }
  return {
    code: 'NETWORK_UNAVAILABLE',
    message: `No se pudo conectar con el servidor remoto (${cause || raw}).`,
    action: 'Comprueba tu conectividad de red y reintenta la sincronización.',
  };
}

function emptyCounters(initialCursor: number): SyncSessionCounters {
  return {
    push: { pending: 0, prepared: 0, transferred: 0, confirmed: 0, bytesTransferred: 0, errors: 0 },
    pull: {
      detected: 0,
      downloaded: 0,
      verified: 0,
      materialized: 0,
      sqliteApplied: 0,
      filesRecovered: 0,
      missingRemoteArchive: 0,
      errors: 0,
    },
    consistency: {
      initialCursor,
      finalCursor: initialCursor,
      conflicts: 0,
      inconsistencies: 0,
      pendingOperations: 0,
    },
  };
}

export class SyncClientService {
  constructor(
    private readonly db: LocalDatabase,
    private readonly config: LocalRuntimeConfig,
    private readonly resourceEngine: ResourceEngineService,
    private readonly obs: ObservabilityService,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  getCloudUrl(): string | null {
    const saved = this.db.getSetting<string>('cloudApiUrl');
    if (saved) return saved;
    const envUrl = process.env.AIVORA_CLOUD_API_URL?.trim().replace(/\/+$/, '');
    return envUrl || 'https://aivora-api.osmanjimenez.dev';
  }

  setCloudUrl(url: string | null): void {
    const cleaned = url?.trim().replace(/\/+$/, '') || null;
    this.db.setSetting('cloudApiUrl', cleaned);
  }

  getDeviceName(): string {
    return this.db.getSetting<string>('deviceName') || hostname();
  }

  setDeviceName(name: string): string {
    const cleaned = name.trim() || hostname();
    this.db.setSetting('deviceName', cleaned);
    return cleaned;
  }

  /** Internal only — NEVER return directly from HTTP endpoints. */
  private getInternalAuthSession(): AuthSession {
    return (
      this.db.getSetting<AuthSession>('authSession') ?? {
        mode: 'local',
        token: null,
        expiresAt: null,
        user: null,
      }
    );
  }

  /** Strict allowlisted DTO — zero tokens or secrets ever exposed. */
  getSanitizedAuthSession(): SanitizedAuthSession {
    const raw = this.getInternalAuthSession();
    return {
      mode: raw.mode,
      authenticated: raw.mode === 'remote' && Boolean(raw.token),
      expiresAt: raw.expiresAt,
      user: raw.user ? { id: raw.user.id, email: raw.user.email, name: raw.user.name } : null,
    };
  }

  private async fetchWithRetry(url: string, init: RequestInit, attempts = 3): Promise<Response> {
    let lastError: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        return await this.fetchImpl(url, init);
      } catch (err) {
        lastError = err;
        const classified = classifyNetworkError(err);
        // Never retry TLS certificate failures
        if (classified.code === 'TLS_CERTIFICATE_UNTRUSTED') throw err;
        if (i < attempts - 1) {
          await new Promise((r) => setTimeout(r, 300 * (i + 1)));
        }
      }
    }
    throw lastError;
  }

  private getIdentraUrl(): string {
    return (process.env['IDENTRA_API_URL'] || 'https://identra-api.osmanjimenez.dev')
      .trim()
      .replace(/\/+$/, '');
  }

  logout(): void {
    const refreshToken = this.db.getSetting<string>('identraRefreshToken');
    if (refreshToken) {
      this.fetchImpl(`${this.getIdentraUrl()}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Identra-Client': 'aivora-local',
        },
        body: JSON.stringify({ clientId: 'aivora-local', refreshToken }),
      }).catch(() => undefined);
      this.db.setSetting('identraRefreshToken', null);
    }
    this.db.setSetting('authSession', {
      mode: 'local',
      token: null,
      expiresAt: null,
      user: null,
    } satisfies AuthSession);
    this.obs.emit({
      component: 'auth',
      event: 'AUTH_LOGOUT',
      category: 'auth',
      status: 'completed',
      message: 'Sesión cerrada localmente.',
    });
  }

  async login(email: string, password: string, cloudApiUrl?: string): Promise<SanitizedAuthSession> {
    if (cloudApiUrl !== undefined) this.setCloudUrl(cloudApiUrl);
    const baseUrl = this.getCloudUrl();
    const cleanEmail = email.trim().toLowerCase();

    if (!baseUrl) {
      const localSession: AuthSession = {
        mode: 'local',
        token: null,
        expiresAt: null,
        user: {
          id: `local-${cleanEmail}`,
          email: cleanEmail,
          name: cleanEmail.split('@')[0] || 'Usuario local',
        },
      };
      this.db.setSetting('authSession', localSession);
      return this.getSanitizedAuthSession();
    }

    const deviceId = this.db.getSetting<string>('deviceId') ?? 'aivora-local-device';
    const res = await this.fetchWithRetry(`${this.getIdentraUrl()}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Identra-Client': 'aivora-local',
      },
      body: JSON.stringify({
        clientId: 'aivora-local',
        identifier: cleanEmail,
        password,
        scope: 'profile aivora:access identra:self',
        device: { key: deviceId, name: this.getDeviceName(), platform: 'desktop' },
      }),
    });

    if (res.status === 401 || res.status === 403) {
      const errData = (await res.json().catch(() => ({}))) as { detail?: string; title?: string };
      throw new Error(
        errData.detail || errData.title || 'Credenciales inválidas o cuenta sin acceso a Aivora en Identra.'
      );
    }
    if (!res.ok) {
      throw new Error(`Error de autenticación en Identra (${res.status}).`);
    }

    const data = (await res.json()) as {
      accessToken: string;
      expiresAt: string;
      refreshToken?: string;
      identity: { id: string; username: string; displayName: string; email: string | null };
    };

    if (data.refreshToken) {
      this.db.setSetting('identraRefreshToken', data.refreshToken);
    }

    const session: AuthSession = {
      mode: 'remote',
      token: data.accessToken,
      expiresAt: data.expiresAt,
      user: {
        id: data.identity.id,
        email: data.identity.email ?? cleanEmail,
        name: data.identity.displayName || data.identity.username,
      },
    };
    this.db.setSetting('authSession', session);
    this.obs.emit({
      component: 'auth',
      event: 'AUTH_LOGIN',
      category: 'auth',
      status: 'completed',
      message: `Propietario autenticado vía Identra (${session.user?.email}).`,
    });
    return this.getSanitizedAuthSession();
  }

  private async ensureFreshAccessToken(session: AuthSession): Promise<string> {
    if (session.token && session.expiresAt && Date.parse(session.expiresAt) - Date.now() > 60_000) {
      return session.token;
    }

    const refreshToken = this.db.getSetting<string>('identraRefreshToken');
    if (!refreshToken) {
      if (session.token && !session.expiresAt) return session.token;
      throw new Error('AUTHENTICATION_EXPIRED: Tu sesión de Identra expiró. Inicia sesión nuevamente.');
    }

    const res = await this.fetchWithRetry(`${this.getIdentraUrl()}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Identra-Client': 'aivora-local',
      },
      body: JSON.stringify({ clientId: 'aivora-local', refreshToken }),
    });

    if (!res.ok) {
      this.db.setSetting('identraRefreshToken', null);
      throw new Error('AUTHENTICATION_EXPIRED: Tu sesión de Identra fue revocada o expiró.');
    }

    const data = (await res.json()) as {
      accessToken: string;
      expiresAt: string;
      refreshToken?: string;
    };
    if (data.refreshToken) {
      this.db.setSetting('identraRefreshToken', data.refreshToken);
    }
    this.db.setSetting('authSession', {
      ...session,
      token: data.accessToken,
      expiresAt: data.expiresAt,
    } satisfies AuthSession);
    return data.accessToken;
  }

  getStatus(): SyncStatusOverview {
    const cloudUrl = this.getCloudUrl();
    const sanitized = this.getSanitizedAuthSession();
    const deviceId = this.db.getSetting<string>('deviceId') ?? 'local-device';
    const deviceName = this.getDeviceName();
    const lastSequence = this.db.getSetting<number>('syncLastSequence') ?? 0;
    const lastSyncedAt = this.db.getSetting<string>('syncLastSyncedAt');
    const lastError = this.db.getSetting<string>('syncLastError');
    const lastErrorCode = this.db.getSetting<string>('syncLastErrorCode');

    const pendingOutboxCount = (
      this.db.db.prepare("SELECT COUNT(*) as c FROM sync_outbox WHERE status != 'confirmed'").get() as { c: number }
    ).c;
    const conflictsCount = (
      this.db.db.prepare('SELECT COUNT(*) as c FROM sync_conflicts WHERE resolved = 0').get() as { c: number }
    ).c;

    const state: SyncStatusOverview['state'] = !cloudUrl
      ? 'unconfigured'
      : conflictsCount > 0
        ? 'conflict'
        : lastError
          ? 'error'
          : lastSyncedAt
            ? 'completed'
            : 'idle';

    return {
      cloudUrl,
      authenticated: sanitized.authenticated,
      ownerEmail: sanitized.user?.email ?? null,
      deviceId,
      deviceName,
      protocolVersion: AIVORA_SYNC_PROTOCOL_VERSION,
      session: sanitized,
      lastSequence,
      lastSyncedAt,
      pendingOutboxCount,
      conflictsCount,
      state,
      lastError,
      lastErrorCode,
    };
  }

  listSessions(): SyncSessionRecord[] {
    const rows = this.db.db
      .prepare('SELECT * FROM sync_sessions ORDER BY finished_at DESC LIMIT 30')
      .all() as Record<string, unknown>[];

    return rows.map((r) => {
      const fallbackCounters = emptyCounters(0);
      let counters: SyncSessionCounters = fallbackCounters;
      if (r['counters_json']) {
        try {
          counters = JSON.parse(String(r['counters_json'])) as SyncSessionCounters;
        } catch {
          counters = fallbackCounters;
        }
      }
      return {
        id: String(r['id']),
        correlationId: String(r['correlation_id'] ?? r['id']),
        direction: r['direction'] as SyncSessionRecord['direction'],
        status: r['status'] as SyncSessionStatus,
        summaryText: String(r['summary_text'] ?? ''),
        uploaded: JSON.parse(String(r['uploaded_json'] || '[]')),
        downloaded: JSON.parse(String(r['downloaded_json'] || '[]')),
        counters,
        conflictsCount: Number(r['conflicts_count'] ?? 0),
        errorCode: r['error_code'] ? String(r['error_code']) : null,
        errorMessage: r['error_message'] ? String(r['error_message']) : null,
        startedAt: String(r['started_at'] ?? r['finished_at']),
        finishedAt: String(r['finished_at']),
      };
    });
  }

  private createRunningSession(
    id: string,
    correlationId: string,
    direction: SyncSessionRecord['direction'],
    startedAt: string,
    initialCursor: number
  ): void {
    this.db.db
      .prepare(
        `INSERT INTO sync_sessions (
          id, correlation_id, direction, status, summary_text, uploaded_json, downloaded_json,
          counters_json, conflicts_count, error_code, error_message, started_at, finished_at
        ) VALUES (?, ?, ?, 'running', 'Sincronización en curso...', '[]', '[]', ?, 0, NULL, NULL, ?, ?)`
      )
      .run(id, correlationId, direction, JSON.stringify(emptyCounters(initialCursor)), startedAt, startedAt);
  }

  private finalizeSession(rec: SyncSessionRecord): SyncSessionRecord {
    this.db.db
      .prepare(
        `UPDATE sync_sessions SET
          status = ?, summary_text = ?, uploaded_json = ?, downloaded_json = ?,
          counters_json = ?, conflicts_count = ?, error_code = ?, error_message = ?, finished_at = ?
         WHERE id = ?`
      )
      .run(
        rec.status,
        rec.summaryText,
        JSON.stringify(rec.uploaded),
        JSON.stringify(rec.downloaded),
        JSON.stringify(rec.counters),
        rec.conflictsCount,
        rec.errorCode,
        rec.errorMessage,
        rec.finishedAt,
        rec.id
      );
    return rec;
  }

  private updateOutboxStatus(
    operationId: string,
    status: OutboxStatus,
    errorCode: string | null = null,
    errorMsg: string | null = null
  ): void {
    this.db.db
      .prepare(
        `UPDATE sync_outbox
         SET status = ?, last_error_code = ?, last_error = ?, retry_count = retry_count + CASE WHEN ? = 'failed' THEN 1 ELSE 0 END, updated_at = ?
         WHERE operation_id = ?`
      )
      .run(status, errorCode, errorMsg, status, new Date().toISOString(), operationId);
  }

  private upsertRemoteArchiveState(params: {
    resourceId: string;
    remoteVersion: string | null;
    remoteRevision: number | null;
    archiveSha256: string | null;
    archiveSize: number;
    hasArchive: boolean;
    lastConfirmedAt?: string | null;
    lastRecoveryVerifiedAt?: string | null;
    lastErrorCode?: string | null;
    lastError?: string | null;
  }): void {
    const now = new Date().toISOString();
    this.db.db
      .prepare(
        `INSERT INTO remote_archive_state (
          resource_id, remote_version, remote_revision, archive_sha256, archive_size,
          has_archive, last_confirmed_at, last_recovery_verified_at, last_checked_at,
          last_error_code, last_error
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(resource_id) DO UPDATE SET
          remote_version = excluded.remote_version,
          remote_revision = excluded.remote_revision,
          archive_sha256 = excluded.archive_sha256,
          archive_size = excluded.archive_size,
          has_archive = excluded.has_archive,
          last_confirmed_at = COALESCE(excluded.last_confirmed_at, remote_archive_state.last_confirmed_at),
          last_recovery_verified_at = COALESCE(excluded.last_recovery_verified_at, remote_archive_state.last_recovery_verified_at),
          last_checked_at = excluded.last_checked_at,
          last_error_code = excluded.last_error_code,
          last_error = excluded.last_error`
      )
      .run(
        params.resourceId,
        params.remoteVersion,
        params.remoteRevision,
        params.archiveSha256,
        params.archiveSize,
        params.hasArchive ? 1 : 0,
        params.lastConfirmedAt ?? null,
        params.lastRecoveryVerifiedAt ?? null,
        now,
        params.lastErrorCode ?? null,
        params.lastError ?? null
      );
  }

  /** Fetch entire paginated remote catalog cleanly (never assumes hasMore: false). */
  async fetchRemoteCatalog(
    cloudUrl: string,
    token: string,
    correlationId: string
  ): Promise<{ organizations: RemoteOrganizationSummary[]; items: RemoteCatalogEntry[]; latestSequence: number }> {
    const allItems: RemoteCatalogEntry[] = [];
    let organizations: RemoteOrganizationSummary[] = [];
    let latestSequence = 0;
    let cursor = 0;
    let hasMore = true;
    let pages = 0;

    while (hasMore && pages < 100) {
      pages++;
      const res = await this.fetchWithRetry(
        `${cloudUrl}/api/sync/catalog?cursor=${cursor}&limit=50`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'X-Correlation-Id': correlationId,
            'X-Aivora-Sync-Protocol': String(AIVORA_SYNC_PROTOCOL_VERSION),
          },
        }
      );

      if (res.status === 401 || res.status === 403) {
        throw new Error('AUTHENTICATION_EXPIRED: Token rechazado por el servidor remoto.');
      }
      if (res.status === 426) {
        throw new Error('PROTOCOL_UPGRADE_REQUIRED: Actualiza Aivora para sincronizar con protocolo v2.');
      }
      if (!res.ok) {
        throw new Error(`NETWORK_UNAVAILABLE: Error consultando catálogo remoto (${res.status}).`);
      }

      const data = (await res.json()) as RemoteCatalogResponse;
      if (pages === 1) organizations = data.organizations;
      allItems.push(...data.items);
      latestSequence = Math.max(latestSequence, data.latestSequence);
      hasMore = Boolean(data.hasMore && data.nextCursor != null);
      cursor = data.nextCursor ?? cursor + data.items.length;
    }

    return { organizations, items: allItems, latestSequence };
  }

  private ensureLocalOrganization(org: RemoteOrganizationSummary): void {
    const existing = this.db.db
      .prepare('SELECT id FROM organizations WHERE id = ?')
      .get(org.id) as { id: string } | undefined;
    const now = new Date().toISOString();
    if (!existing) {
      const slugConflict = this.db.db
        .prepare('SELECT id FROM organizations WHERE slug = ?')
        .get(org.slug) as { id: string } | undefined;
      const safeSlug = slugConflict ? `${org.slug}-${org.id.slice(0, 6)}` : org.slug;
      this.db.db
        .prepare(
          `INSERT INTO organizations (id, slug, name, description, kind, sync_policy, revision, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'remote-authorized', ?, ?, ?)`
        )
        .run(org.id, safeSlug, org.name, org.description, org.kind, org.revision, now, now);
    } else {
      this.db.db
        .prepare(
          'UPDATE organizations SET name = ?, description = ?, revision = ?, updated_at = ? WHERE id = ?'
        )
        .run(org.name, org.description, org.revision, now, org.id);
    }
  }

  /** Push a single local resource as a binary ZIP archive with strict validation & confirmation. */
  async pushSingleResource(
    resourceId: string,
    opts?: { sessionId?: string; correlationId?: string; operationId?: string }
  ): Promise<{ ok: boolean; status: 'applied' | 'idempotent' | 'conflict' | 'failed'; errorCode?: string; message?: string; revision?: number; archiveSize?: number }> {
    const cloudUrl = this.getCloudUrl();
    const session = this.getInternalAuthSession();
    if (!cloudUrl || session.mode !== 'remote' || !session.token) {
      return { ok: false, status: 'failed', errorCode: 'AUTHENTICATION_EXPIRED', message: 'Sesión remota no disponible.' };
    }

    const token = await this.ensureFreshAccessToken(session);
    const correlationId = opts?.correlationId ?? randomUUID();
    const sessionId = opts?.sessionId ?? null;
    const operationId = opts?.operationId ?? randomUUID();
    const deviceId = this.db.getSetting<string>('deviceId') ?? 'local-device';

    const resRecord = this.resourceEngine.getResourceById(resourceId);
    if (!resRecord) {
      return { ok: false, status: 'failed', errorCode: 'LOCAL_METADATA_MISSING', message: 'Recurso no encontrado en SQLite local.' };
    }
    if (resRecord.syncPolicy !== 'remote-authorized') {
      return { ok: false, status: 'failed', errorCode: 'AUTHORIZATION_DENIED', message: 'Recurso marcado como local-only.' };
    }

    const orgRow = this.db.db
      .prepare('SELECT id, slug, name, kind, sync_policy FROM organizations WHERE id = ?')
      .get(resRecord.organizationId) as { id: string; slug: string; name: string; kind: string; sync_policy: string } | undefined;

    if (!orgRow || orgRow.sync_policy === 'local-only') {
      return { ok: false, status: 'failed', errorCode: 'AUTHORIZATION_DENIED', message: 'La organización es local-only.' };
    }

    const t0 = Date.now();
    this.obs.emit({
      component: 'sync-push',
      event: 'RESOURCE_SELECTED',
      category: 'sync',
      operationId,
      correlationId,
      sessionId,
      resourceId,
      organizationId: resRecord.organizationId,
      version: resRecord.latestVersion,
      stage: 'prepare',
      status: 'ok',
      message: `Preparando paquete ZIP para ${resRecord.displayName} v${resRecord.latestVersion}.`,
    });

    // 1. Verify local integrity before zipping
    const integrity = this.resourceEngine.verifyLocalResourceIntegrity(resourceId);
    if (!integrity.integrityVerified) {
      this.obs.emit({
        level: 'ERROR',
        component: 'sync-push',
        event: 'RESOURCE_VALIDATED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId,
        version: resRecord.latestVersion,
        stage: 'validate',
        status: 'failed',
        errorCode: 'LOCAL_FILES_MISSING',
        message: `Integridad local incompleta (${integrity.missingFiles.length} faltantes, ${integrity.corruptedFiles.length} corruptos).`,
        recommendedAction: 'Verifica o recupera los archivos locales antes de subir el respaldo.',
      });
      return { ok: false, status: 'failed', errorCode: 'LOCAL_FILES_MISSING', message: 'Archivos locales faltantes o dañados.' };
    }

    // 2. Collect version files and validate uncompressed limits
    const files = this.resourceEngine.getVersionFilesWithContent(resourceId, resRecord.latestVersion);
    if (files.length > SYNC_LIMITS.MAX_FILES_PER_PACKAGE) {
      return {
        ok: false,
        status: 'failed',
        errorCode: 'ARCHIVE_TOO_LARGE',
        message: `Supera el límite de ${SYNC_LIMITS.MAX_FILES_PER_PACKAGE} archivos por paquete.`,
      };
    }

    let totalUncompressed = 0;
    for (const f of files) {
      if (f.content.length > SYNC_LIMITS.MAX_SINGLE_FILE_BYTES) {
        return {
          ok: false,
          status: 'failed',
          errorCode: 'ARCHIVE_TOO_LARGE',
          message: `El archivo ${f.relativePath} excede el límite individual de ${SYNC_LIMITS.MAX_SINGLE_FILE_BYTES} bytes.`,
        };
      }
      totalUncompressed += f.content.length;
    }
    if (totalUncompressed > SYNC_LIMITS.MAX_UNCOMPRESSED_BYTES) {
      return {
        ok: false,
        status: 'failed',
        errorCode: 'ARCHIVE_TOO_LARGE',
        message: `Contenido descomprimido (${totalUncompressed} bytes) excede el límite de ${SYNC_LIMITS.MAX_UNCOMPRESSED_BYTES} bytes.`,
      };
    }

    // 3. Deterministic ZIP compression
    const zipBuffer = await createZipFromFiles(files, { deterministic: true });
    const archiveSha256 = sha256Buffer(zipBuffer);
    const verRow = this.resourceEngine.getVersion(resourceId, resRecord.latestVersion);
    const contentHash = verRow?.manifestHash ?? '';

    this.obs.emit({
      component: 'sync-push',
      event: 'ARCHIVE_CREATED',
      category: 'sync',
      operationId,
      correlationId,
      sessionId,
      resourceId,
      version: resRecord.latestVersion,
      stage: 'compress',
      status: 'ok',
      bytesProcessed: zipBuffer.length,
      message: `ZIP comprimido (${zipBuffer.length} bytes, SHA-256 ${archiveSha256.slice(0, 12)}).`,
      context: { fileCount: files.length, uncompressedBytes: totalUncompressed, compressedBytes: zipBuffer.length },
    });

    if (zipBuffer.length > SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES) {
      this.obs.emit({
        level: 'WARN',
        component: 'sync-push',
        event: 'ARCHIVE_SIZE_VALIDATED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId,
        version: resRecord.latestVersion,
        stage: 'validate',
        status: 'failed',
        bytesProcessed: zipBuffer.length,
        errorCode: 'ARCHIVE_TOO_LARGE',
        message: `ZIP comprimido (${zipBuffer.length} B) supera el límite remoto (${SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES} B). El recurso sigue disponible localmente.`,
        recommendedAction: 'Reduce archivos pesados innecesarios o mantén este recurso como respaldo local/Git.',
      });
      this.upsertRemoteArchiveState({
        resourceId,
        remoteVersion: null,
        remoteRevision: null,
        archiveSha256: null,
        archiveSize: zipBuffer.length,
        hasArchive: false,
        lastErrorCode: 'ARCHIVE_TOO_LARGE',
        lastError: `Excede el límite remoto de ${SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES} bytes.`,
      });
      return {
        ok: false,
        status: 'failed',
        errorCode: 'ARCHIVE_TOO_LARGE',
        message: `El ZIP (${zipBuffer.length} bytes) supera el límite remoto de ${SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES} bytes.`,
      };
    }

    const remoteState = this.db.db
      .prepare('SELECT remote_revision FROM remote_archive_state WHERE resource_id = ?')
      .get(resourceId) as { remote_revision: number | null } | undefined;
    const baseRevision = remoteState?.remote_revision ?? 0;

    this.obs.emit({
      component: 'sync-push',
      event: 'UPLOAD_STARTED',
      category: 'sync',
      operationId,
      correlationId,
      sessionId,
      resourceId,
      version: resRecord.latestVersion,
      revision: baseRevision,
      stage: 'upload',
      status: 'pending',
      bytesProcessed: zipBuffer.length,
      message: `Subiendo ZIP binario de ${resRecord.slug} v${resRecord.latestVersion}...`,
    });

    const uploadRes = await this.fetchWithRetry(
      `${cloudUrl}/api/sync/archives/${encodeURIComponent(resourceId)}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/zip',
          'X-Correlation-Id': correlationId,
          'X-Aivora-Sync-Protocol': String(AIVORA_SYNC_PROTOCOL_VERSION),
          'X-Organization-Id': resRecord.organizationId,
          'X-Organization-Slug': orgRow.slug,
          'X-Organization-Name': orgRow.name,
          'X-Organization-Kind': orgRow.kind,
          'X-Resource-Type': resRecord.type,
          'X-Resource-Slug': resRecord.slug,
          'X-Resource-Display-Name': resRecord.displayName,
          'X-Resource-Version': resRecord.latestVersion,
          'X-Base-Revision': String(baseRevision),
          'X-Archive-Sha256': archiveSha256,
          'X-Content-Hash': contentHash,
          'X-Operation-Id': operationId,
          'X-Device-Id': deviceId,
          'X-Device-Name': this.getDeviceName(),
        },
        body: new Uint8Array(zipBuffer),
      }
    );

    if (uploadRes.status === 409) {
      const errBody = (await uploadRes.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
      const code = (errBody.error?.code as SyncErrorCode) || 'REVISION_CONFLICT';
      const msg = errBody.error?.message || 'Conflicto de versión o revisión remota.';
      this.db.db
        .prepare(
          `INSERT OR IGNORE INTO sync_conflicts (id, entity_type, entity_id, local_payload_json, server_payload_json, reason, resolved, created_at)
           VALUES (?, 'resource', ?, ?, ?, ?, 0, ?)`
        )
        .run(
          operationId,
          resourceId,
          JSON.stringify({ version: resRecord.latestVersion, archiveSha256 }),
          JSON.stringify(errBody.error ?? {}),
          msg,
          new Date().toISOString()
        );
      this.obs.emit({
        level: 'WARN',
        component: 'sync-push',
        event: 'PUSH_FAILED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId,
        version: resRecord.latestVersion,
        stage: 'confirm',
        status: 'failed',
        errorCode: code,
        message: msg,
        recommendedAction: 'Ejecuta una reconciliación o incrementa la versión SemVer antes de reintentar.',
      });
      return { ok: false, status: 'conflict', errorCode: code, message: msg };
    }

    if (uploadRes.status === 507 || uploadRes.status === 413) {
      const errBody = (await uploadRes.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
      const code = uploadRes.status === 507 ? 'STORAGE_QUOTA_EXCEEDED' : 'ARCHIVE_TOO_LARGE';
      const msg = errBody.error?.message || 'Límite de almacenamiento remoto alcanzado.';
      this.obs.emit({
        level: 'ERROR',
        component: 'sync-push',
        event: 'PUSH_FAILED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId,
        stage: 'upload',
        status: 'failed',
        errorCode: code,
        message: msg,
        recommendedAction: 'Revisa el uso de almacenamiento remoto o excluye recursos pesados.',
      });
      return { ok: false, status: 'failed', errorCode: code, message: msg };
    }

    if (!uploadRes.ok) {
      const errBody = (await uploadRes.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
      const code = errBody.error?.code || 'NETWORK_UNAVAILABLE';
      const msg = errBody.error?.message || `Error HTTP ${uploadRes.status} al subir ZIP.`;
      this.obs.emit({
        level: 'ERROR',
        component: 'sync-push',
        event: 'PUSH_FAILED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId,
        stage: 'upload',
        status: 'failed',
        errorCode: code,
        message: msg,
      });
      return { ok: false, status: 'failed', errorCode: code, message: msg };
    }

    const confirmed = (await uploadRes.json()) as RemoteArchiveUploadResponse;

    // Verify returned SHA-256 and resource identity match what we uploaded
    if (confirmed.resourceId !== resourceId || confirmed.archiveSha256 !== archiveSha256) {
      this.obs.emit({
        level: 'ERROR',
        component: 'sync-push',
        event: 'REMOTE_HASH_CONFIRMED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId,
        stage: 'confirm',
        status: 'failed',
        errorCode: 'ARCHIVE_HASH_MISMATCH',
        message: 'La confirmación remota devolvió un hash o identidad que no coincide con el ZIP enviado.',
      });
      return { ok: false, status: 'failed', errorCode: 'ARCHIVE_HASH_MISMATCH', message: 'Hash remoto no coincide.' };
    }

    const now = new Date().toISOString();
    this.upsertRemoteArchiveState({
      resourceId,
      remoteVersion: confirmed.version,
      remoteRevision: confirmed.revision,
      archiveSha256: confirmed.archiveSha256,
      archiveSize: confirmed.archiveSize,
      hasArchive: true,
      lastConfirmedAt: now,
      lastErrorCode: null,
      lastError: null,
    });

    this.db.db
      .prepare('UPDATE resources SET remote_available = 1, revision = ?, updated_at = ? WHERE id = ?')
      .run(confirmed.revision, now, resourceId);

    this.obs.emit({
      component: 'sync-push',
      event: 'REMOTE_HASH_CONFIRMED',
      category: 'sync',
      operationId,
      correlationId,
      sessionId,
      resourceId,
      organizationId: resRecord.organizationId,
      version: confirmed.version,
      revision: confirmed.revision,
      stage: 'confirm',
      status: 'ok',
      durationMs: Date.now() - t0,
      bytesProcessed: confirmed.archiveSize,
      message: `Respaldo ZIP confirmado remotamente (${resRecord.slug} v${confirmed.version}, rev ${confirmed.revision}, ${confirmed.archiveSize} B).`,
      context: { status: confirmed.status, archiveSha256: confirmed.archiveSha256 },
    });

    return {
      ok: true,
      status: confirmed.status,
      revision: confirmed.revision,
      archiveSize: confirmed.archiveSize,
    };
  }

  /** Download, verify, extract, materialize locally via ResourceEngineService, and verify SQLite+FS. */
  async pullSingleResource(
    item: RemoteCatalogEntry,
    opts?: { sessionId?: string; correlationId?: string }
  ): Promise<{
    ok: boolean;
    filesRecovered: number;
    errorCode?: SyncErrorCode;
    message?: string;
  }> {
    const cloudUrl = this.getCloudUrl();
    const session = this.getInternalAuthSession();
    if (!cloudUrl || session.mode !== 'remote' || !session.token) {
      return { ok: false, filesRecovered: 0, errorCode: 'AUTHENTICATION_EXPIRED', message: 'Sesión remota no disponible.' };
    }

    const token = await this.ensureFreshAccessToken(session);
    const correlationId = opts?.correlationId ?? randomUUID();
    const sessionId = opts?.sessionId ?? null;
    const operationId = randomUUID();
    const t0 = Date.now();

    if (!item.hasArchive) {
      const msg = `El recurso remoto "${item.displayName}" (${item.slug} v${item.version}) solo tiene metadatos y carece de paquete ZIP.`;
      this.upsertRemoteArchiveState({
        resourceId: item.resourceId,
        remoteVersion: item.version,
        remoteRevision: item.revision,
        archiveSha256: null,
        archiveSize: 0,
        hasArchive: false,
        lastErrorCode: 'REMOTE_ARCHIVE_MISSING',
        lastError: msg,
      });
      this.obs.emit({
        level: 'ERROR',
        component: 'sync-pull',
        event: 'REMOTE_ARCHIVE_MISSING',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId: item.resourceId,
        organizationId: item.organizationId,
        version: item.version,
        revision: item.revision,
        stage: 'download',
        status: 'failed',
        errorCode: 'REMOTE_ARCHIVE_MISSING',
        message: msg,
        recommendedAction: 'Ejecuta una subida desde el dispositivo origen o recupera el recurso desde respaldo Git.',
      });
      return { ok: false, filesRecovered: 0, errorCode: 'REMOTE_ARCHIVE_MISSING', message: msg };
    }

    this.obs.emit({
      component: 'sync-pull',
      event: 'ARCHIVE_DOWNLOAD_STARTED',
      category: 'sync',
      operationId,
      correlationId,
      sessionId,
      resourceId: item.resourceId,
      version: item.version,
      revision: item.revision,
      stage: 'download',
      status: 'pending',
      message: `Descargando ZIP de ${item.displayName} v${item.version}...`,
    });

    const dlRes = await this.fetchWithRetry(
      `${cloudUrl}/api/sync/archives/${encodeURIComponent(item.resourceId)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Correlation-Id': correlationId,
          'X-Aivora-Sync-Protocol': String(AIVORA_SYNC_PROTOCOL_VERSION),
        },
      }
    );

    if (dlRes.status === 404) {
      const msg = `Paquete ZIP no encontrado en el servidor para ${item.slug}.`;
      this.obs.emit({
        level: 'ERROR',
        component: 'sync-pull',
        event: 'REMOTE_ARCHIVE_MISSING',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId: item.resourceId,
        stage: 'download',
        status: 'failed',
        errorCode: 'REMOTE_ARCHIVE_MISSING',
        message: msg,
        recommendedAction: 'Sube el respaldo desde un dispositivo que contenga los archivos originales.',
      });
      return { ok: false, filesRecovered: 0, errorCode: 'REMOTE_ARCHIVE_MISSING', message: msg };
    }

    if (!dlRes.ok) {
      return {
        ok: false,
        filesRecovered: 0,
        errorCode: 'NETWORK_UNAVAILABLE',
        message: `Error HTTP ${dlRes.status} descargando ZIP.`,
      };
    }

    const zipBuf = Buffer.from(await dlRes.arrayBuffer());
    const expectedSha = (dlRes.headers.get('x-archive-sha256') || item.archiveSha256 || '').toLowerCase();
    const actualSha = sha256Buffer(zipBuf);

    this.obs.emit({
      component: 'sync-pull',
      event: 'ARCHIVE_DOWNLOAD_COMPLETED',
      category: 'sync',
      operationId,
      correlationId,
      sessionId,
      resourceId: item.resourceId,
      version: item.version,
      stage: 'download',
      status: 'ok',
      bytesProcessed: zipBuf.length,
      message: `ZIP descargado (${zipBuf.length} bytes).`,
    });

    if (expectedSha && actualSha !== expectedSha) {
      this.obs.emit({
        level: 'ERROR',
        component: 'sync-pull',
        event: 'ARCHIVE_HASH_VERIFIED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId: item.resourceId,
        stage: 'verify',
        status: 'failed',
        errorCode: 'ARCHIVE_HASH_MISMATCH',
        message: `Hash SHA-256 inválido tras descarga (esperado ${expectedSha.slice(0, 12)}, recibido ${actualSha.slice(0, 12)}).`,
        recommendedAction: 'Reintenta la descarga; si persiste, vuelve a subir el recurso desde el dispositivo origen.',
      });
      return { ok: false, filesRecovered: 0, errorCode: 'ARCHIVE_HASH_MISMATCH', message: 'Hash ZIP corrupto.' };
    }

    this.obs.emit({
      component: 'sync-pull',
      event: 'ARCHIVE_HASH_VERIFIED',
      category: 'sync',
      operationId,
      correlationId,
      sessionId,
      resourceId: item.resourceId,
      version: item.version,
      stage: 'verify',
      status: 'ok',
      message: `Hash SHA-256 verificado (${actualSha.slice(0, 12)}).`,
    });

    // Safe local extraction with strict ZIP security & size limits
    let extracted;
    try {
      extracted = await extractZipSafely(zipBuf, this.config, {
        maxZipBytes: SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES,
        maxExtractedBytes: SYNC_LIMITS.MAX_UNCOMPRESSED_BYTES,
        maxSingleFileBytes: SYNC_LIMITS.MAX_SINGLE_FILE_BYTES,
        maxZipFiles: SYNC_LIMITS.MAX_FILES_PER_PACKAGE,
      });
    } catch (err) {
      const msg = (err as Error).message;
      this.obs.emit({
        level: 'ERROR',
        component: 'sync-pull',
        event: 'ARCHIVE_EXTRACTION_FAILED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId: item.resourceId,
        stage: 'extract',
        status: 'failed',
        errorCode: 'ARCHIVE_SECURITY_VALIDATION_FAILED',
        message: msg,
        recommendedAction: 'Revisa el contenido del paquete en el dispositivo de origen.',
      });
      return { ok: false, filesRecovered: 0, errorCode: 'ARCHIVE_SECURITY_VALIDATION_FAILED', message: msg };
    }

    // Materialize via existing ResourceEngineService.importResource (preserving remote UUID, skipOutbox: true)
    try {
      const imported = this.resourceEngine.importResource({
        organizationId: item.organizationId,
        resourceId: item.resourceId,
        files: extracted.files,
        provenance: 'remote-sync',
        displayName: item.displayName,
        slug: item.slug,
        version: item.version,
        type: item.type,
        syncPolicy: 'remote-authorized',
        skipOutbox: true,
        remoteRevision: item.revision,
        changelog: `Recuperado vía sincronización ZIP v${item.version} (rev ${item.revision})`,
      });

      // Mandatory post-write verification of SQLite + filesystem
      const verified = this.resourceEngine.verifyLocalResourceIntegrity(imported.resource.id);
      if (!verified.integrityVerified) {
        this.obs.emit({
          level: 'ERROR',
          component: 'sync-pull',
          event: 'LOCAL_INTEGRITY_VERIFIED',
          category: 'sync',
          operationId,
          correlationId,
          sessionId,
          resourceId: item.resourceId,
          stage: 'verify_local',
          status: 'failed',
          errorCode: 'FILESYSTEM_WRITE_FAILED',
          message: 'La verificación posterior a la materialización detectó archivos faltantes o corruptos.',
        });
        return { ok: false, filesRecovered: 0, errorCode: 'FILESYSTEM_WRITE_FAILED', message: 'Integridad local falló tras materializar.' };
      }

      const now = new Date().toISOString();
      this.upsertRemoteArchiveState({
        resourceId: item.resourceId,
        remoteVersion: item.version,
        remoteRevision: item.revision,
        archiveSha256: actualSha,
        archiveSize: zipBuf.length,
        hasArchive: true,
        lastConfirmedAt: item.updatedAt,
        lastRecoveryVerifiedAt: now,
        lastErrorCode: null,
        lastError: null,
      });

      this.obs.emit({
        component: 'sync-pull',
        event: 'LOCAL_INTEGRITY_VERIFIED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId: item.resourceId,
        organizationId: item.organizationId,
        version: item.version,
        revision: item.revision,
        stage: 'materialize',
        status: 'ok',
        durationMs: Date.now() - t0,
        bytesProcessed: verified.totalLocalBytes,
        message: `Recurso "${imported.resource.displayName}" v${item.version} materializado y verificado (${verified.presentFiles} archivos).`,
        context: { filesRecovered: verified.presentFiles, sqlitePersisted: true },
      });

      return { ok: true, filesRecovered: verified.presentFiles };
    } catch (err) {
      const msg = (err as Error).message;
      this.obs.emit({
        level: 'ERROR',
        component: 'sync-pull',
        event: 'RESOURCE_VALIDATION_FAILED',
        category: 'sync',
        operationId,
        correlationId,
        sessionId,
        resourceId: item.resourceId,
        stage: 'materialize',
        status: 'failed',
        errorCode: 'RESOURCE_VALIDATION_FAILED',
        message: msg,
      });
      return { ok: false, filesRecovered: 0, errorCode: 'RESOURCE_VALIDATION_FAILED', message: msg };
    }
  }

  /** Full Local-First ZIP Synchronization (Push + Pull + Reconciliation). */
  async runManualSync(direction: 'push' | 'pull' | 'both' = 'both'): Promise<{
    pushed: number;
    pulledResources: number;
    conflicts: number;
    latestSequence: number;
    session: SyncSessionRecord;
  }> {
    const cloudUrl = this.getCloudUrl();
    const session = this.getInternalAuthSession();
    if (!cloudUrl) {
      throw new Error('API remota no configurada. Configura la URL del Worker de Cloudflare o trabaja en modo local.');
    }
    if (session.mode !== 'remote' || !session.token) {
      throw new Error('AUTHENTICATION_EXPIRED: Inicia sesión como propietario autorizado para sincronizar.');
    }

    const sessionId = randomUUID();
    const correlationId = randomUUID();
    const startedAt = new Date().toISOString();
    const initialCursor = this.db.getSetting<number>('syncLastSequence') ?? 0;
    const counters = emptyCounters(initialCursor);
    const uploadedItems: SyncSessionItem[] = [];
    const downloadedItems: SyncSessionItem[] = [];

    this.createRunningSession(sessionId, correlationId, direction, startedAt, initialCursor);

    const localCountBefore = (this.db.db.prepare('SELECT COUNT(*) as c FROM resources').get() as { c: number }).c;
    this.obs.emit({
      component: 'sync',
      event: direction === 'pull' ? 'PULL_STARTED' : 'PUSH_STARTED',
      category: 'sync',
      correlationId,
      sessionId,
      stage: 'start',
      status: 'ok',
      message: `Iniciando sincronización (${direction}). Cursor inicial: ${initialCursor}, recursos locales: ${localCountBefore}.`,
      context: { direction, initialCursor, localCountBefore },
    });

    let latestSequence = initialCursor;
    let lastErrorCode: string | null = null;
    let lastErrorMsg: string | null = null;

    try {
      const freshToken = await this.ensureFreshAccessToken(session);

      // Always consult remote catalog first so we can detect Windows scenario (local without remote ZIP) & macOS scenario (metadata-only)
      const catalog = await this.fetchRemoteCatalog(cloudUrl, freshToken, correlationId);
      const remoteById = new Map<string, RemoteCatalogEntry>();
      for (const item of catalog.items) {
        remoteById.set(item.resourceId, item);
      }

      this.obs.emit({
        component: 'sync',
        event: 'REMOTE_CATALOG_RECEIVED',
        category: 'sync',
        correlationId,
        sessionId,
        stage: 'catalog',
        status: 'ok',
        message: `Catálogo remoto recibido: ${catalog.organizations.length} org(s), ${catalog.items.length} recurso(s), secuencia ${catalog.latestSequence}.`,
        context: {
          remoteOrgs: catalog.organizations.length,
          remoteItems: catalog.items.length,
          remoteWithArchive: catalog.items.filter((i) => i.hasArchive && !i.deleted).length,
          remoteMetadataOnly: catalog.items.filter((i) => !i.hasArchive && !i.deleted).length,
        },
      });

      // 1. PUSH
      if (direction === 'push' || direction === 'both') {
        // Detect Windows scenario: local remote-authorized resources that lack a remote ZIP or have outdated remote revision
        const localAuthResources = this.db.db
          .prepare(
            `SELECT r.id, r.slug, r.latest_version, r.organization_id
             FROM resources r
             JOIN organizations o ON o.id = r.organization_id
             WHERE r.sync_policy = 'remote-authorized' AND o.sync_policy = 'remote-authorized'`
          )
          .all() as { id: string; slug: string; latest_version: string; organization_id: string }[];

        for (const lr of localAuthResources) {
          const remoteItem = remoteById.get(lr.id);
          const alreadyQueued = this.db.db
            .prepare("SELECT operation_id FROM sync_outbox WHERE entity_type = 'resource' AND entity_id = ? AND status != 'confirmed'")
            .get(lr.id);

          if (!alreadyQueued && (!remoteItem || !remoteItem.hasArchive || remoteItem.deleted)) {
            this.resourceEngine.enqueueOutbox('resource', lr.id, 'upsert', {
              resourceId: lr.id,
              version: lr.latest_version,
              slug: lr.slug,
              reason: 'missing_remote_archive',
            });
          }
        }

        const outboxRows = this.db.db
          .prepare("SELECT * FROM sync_outbox WHERE status != 'confirmed' ORDER BY created_at ASC LIMIT 200")
          .all() as Record<string, unknown>[];

        counters.push.pending = outboxRows.length;

        for (const row of outboxRows) {
          const operationId = String(row['operation_id']);
          const entityType = String(row['entity_type']);
          const entityId = String(row['entity_id']);
          const action = String(row['action']) as 'upsert' | 'delete';
          const payload = JSON.parse(String(row['payload_json'] || '{}')) as Record<string, unknown>;

          if (entityType === 'organization') {
            this.updateOutboxStatus(operationId, 'uploading');
            const orgRow = this.db.db
              .prepare('SELECT id, slug, name, description, kind, revision FROM organizations WHERE id = ?')
              .get(entityId) as Record<string, unknown> | undefined;
            const orgRes = await this.fetchWithRetry(`${cloudUrl}/api/sync/organizations`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${freshToken}`,
                'Content-Type': 'application/json',
                'X-Correlation-Id': correlationId,
              },
              body: JSON.stringify({
                id: entityId,
                slug: String(orgRow?.['slug'] ?? payload['slug'] ?? entityId),
                name: String(orgRow?.['name'] ?? payload['name'] ?? 'Organización'),
                description: String(orgRow?.['description'] ?? payload['description'] ?? ''),
                kind: String(orgRow?.['kind'] ?? payload['kind'] ?? 'personal'),
                action,
                baseRevision: Number(row['base_revision'] ?? 0),
                operationId,
              }),
            });
            if (orgRes.ok) {
              const d = (await orgRes.json()) as { latestSequence?: number };
              if (d.latestSequence) latestSequence = Math.max(latestSequence, d.latestSequence);
              this.db.db.prepare('DELETE FROM sync_outbox WHERE operation_id = ?').run(operationId);
              counters.push.confirmed++;
              uploadedItems.push({ entityId, label: String(orgRow?.['name'] ?? entityId), action, status: 'ok' });
            } else {
              this.updateOutboxStatus(operationId, 'failed', 'NETWORK_UNAVAILABLE', `HTTP ${orgRes.status}`);
              counters.push.errors++;
            }
            continue;
          }

          if (entityType === 'resource' && action === 'delete') {
            this.updateOutboxStatus(operationId, 'uploading');
            const delRes = await this.fetchWithRetry(
              `${cloudUrl}/api/sync/archives/${encodeURIComponent(entityId)}`,
              {
                method: 'DELETE',
                headers: {
                  Authorization: `Bearer ${freshToken}`,
                  'X-Correlation-Id': correlationId,
                  'X-Operation-Id': operationId,
                },
              }
            );
            if (delRes.ok) {
              this.db.db.prepare('DELETE FROM sync_outbox WHERE operation_id = ?').run(operationId);
              counters.push.confirmed++;
              uploadedItems.push({ entityId, label: String(payload['slug'] ?? entityId), action: 'delete', status: 'ok' });
            } else {
              this.updateOutboxStatus(operationId, 'failed', 'NETWORK_UNAVAILABLE', `HTTP ${delRes.status}`);
              counters.push.errors++;
            }
            continue;
          }

          if (entityType === 'resource' && action === 'upsert') {
            this.updateOutboxStatus(operationId, 'prepared');
            counters.push.prepared++;
            this.updateOutboxStatus(operationId, 'uploading');
            counters.push.transferred++;

            const pushRes = await this.pushSingleResource(entityId, { sessionId, correlationId, operationId });
            if (pushRes.ok) {
              this.db.db.prepare('DELETE FROM sync_outbox WHERE operation_id = ?').run(operationId);
              counters.push.confirmed++;
              counters.push.bytesTransferred += pushRes.archiveSize ?? 0;
              uploadedItems.push({
                entityId,
                label: String(payload['slug'] ?? entityId),
                action: 'upsert',
                revision: pushRes.revision,
                archiveSize: pushRes.archiveSize,
                status: 'ok',
              });
            } else if (pushRes.status === 'conflict') {
              this.updateOutboxStatus(operationId, 'conflict', pushRes.errorCode ?? 'REVISION_CONFLICT', pushRes.message ?? null);
              counters.consistency.conflicts++;
              counters.push.errors++;
              lastErrorCode = pushRes.errorCode ?? 'REVISION_CONFLICT';
              lastErrorMsg = pushRes.message ?? 'Conflicto remoto';
              uploadedItems.push({
                entityId,
                label: String(payload['slug'] ?? entityId),
                action: 'upsert',
                status: 'conflict',
                errorCode: lastErrorCode,
              });
            } else {
              const outStatus: OutboxStatus =
                pushRes.errorCode === 'STORAGE_QUOTA_EXCEEDED' || pushRes.errorCode === 'ARCHIVE_TOO_LARGE'
                  ? 'blocked_by_quota'
                  : 'failed';
              this.updateOutboxStatus(operationId, outStatus, pushRes.errorCode ?? 'NETWORK_UNAVAILABLE', pushRes.message ?? null);
              counters.push.errors++;
              lastErrorCode = pushRes.errorCode ?? 'NETWORK_UNAVAILABLE';
              lastErrorMsg = pushRes.message ?? 'Error al subir paquete ZIP.';
              uploadedItems.push({
                entityId,
                label: String(payload['slug'] ?? entityId),
                action: 'upsert',
                status: 'failed',
                errorCode: lastErrorCode,
              });
            }
          }
        }
      }

      // 2. PULL (Real ZIP download + local extraction + SQLite & FS materialization)
      if (direction === 'pull' || direction === 'both') {
        const freshCatalog =
          direction === 'both' && counters.push.confirmed > 0
            ? await this.fetchRemoteCatalog(cloudUrl, freshToken, correlationId)
            : catalog;

        for (const org of freshCatalog.organizations) {
          if (!org.deleted) this.ensureLocalOrganization(org);
        }

        const activeRemoteItems = freshCatalog.items.filter((i) => !i.deleted);
        counters.pull.detected = activeRemoteItems.length;

        for (const item of activeRemoteItems) {
          const localRes = this.resourceEngine.getResourceById(item.resourceId);
          const localIntegrity = localRes
            ? this.resourceEngine.verifyLocalResourceIntegrity(item.resourceId)
            : null;

          // If local already has exact version AND integrity is verified AND remote has archive -> skip download
          if (
            localRes &&
            localIntegrity?.integrityVerified &&
            localRes.latestVersion === item.version &&
            item.hasArchive
          ) {
            this.upsertRemoteArchiveState({
              resourceId: item.resourceId,
              remoteVersion: item.version,
              remoteRevision: item.revision,
              archiveSha256: item.archiveSha256,
              archiveSize: item.archiveSize,
              hasArchive: true,
              lastConfirmedAt: item.updatedAt,
              lastErrorCode: null,
              lastError: null,
            });
            continue;
          }

          // Metadata-only remote record (macOS defect scenario!)
          if (!item.hasArchive) {
            counters.pull.missingRemoteArchive++;
            counters.consistency.inconsistencies++;
            lastErrorCode = 'REMOTE_ARCHIVE_MISSING';
            lastErrorMsg = `Recurso "${item.displayName}" existe remotamente solo como metadatos sin paquete ZIP.`;
            await this.pullSingleResource(item, { sessionId, correlationId }); // emits structured REMOTE_ARCHIVE_MISSING
            downloadedItems.push({
              entityId: item.resourceId,
              label: item.displayName,
              action: 'pull',
              version: item.version,
              status: 'missing_archive',
              errorCode: 'REMOTE_ARCHIVE_MISSING',
            });
            continue;
          }

          // Download + Verify + Materialize
          const pullRes = await this.pullSingleResource(item, { sessionId, correlationId });
          if (pullRes.ok) {
            counters.pull.downloaded++;
            counters.pull.verified++;
            counters.pull.materialized++;
            counters.pull.sqliteApplied++;
            counters.pull.filesRecovered += pullRes.filesRecovered;
            downloadedItems.push({
              entityId: item.resourceId,
              label: item.displayName,
              action: 'pull',
              version: item.version,
              revision: item.revision,
              archiveSize: item.archiveSize,
              status: 'ok',
            });
          } else {
            counters.pull.errors++;
            lastErrorCode = pullRes.errorCode ?? 'ARCHIVE_EXTRACTION_FAILED';
            lastErrorMsg = pullRes.message ?? 'Error materializando recurso descargado.';
            downloadedItems.push({
              entityId: item.resourceId,
              label: item.displayName,
              action: 'pull',
              version: item.version,
              status: 'failed',
              errorCode: lastErrorCode,
            });
          }
        }

        // ONLY commit cursor if there were NO pull errors and NO missing remote archives!
        if (counters.pull.errors === 0 && counters.pull.missingRemoteArchive === 0) {
          latestSequence = Math.max(latestSequence, freshCatalog.latestSequence);
          this.db.setSetting('syncLastSequence', latestSequence);
          this.obs.emit({
            component: 'sync-pull',
            event: 'CURSOR_COMMITTED',
            category: 'sync',
            correlationId,
            sessionId,
            stage: 'cursor',
            status: 'ok',
            message: `Cursor confirmado en secuencia ${latestSequence}.`,
            context: { initialCursor, finalCursor: latestSequence },
          });
        } else {
          this.obs.emit({
            level: 'WARN',
            component: 'sync-pull',
            event: 'CURSOR_COMMITTED',
            category: 'sync',
            correlationId,
            sessionId,
            stage: 'cursor',
            status: 'skipped',
            errorCode: 'CURSOR_INCONSISTENT',
            message: `Cursor retenido en ${initialCursor} porque hubo ${counters.pull.missingRemoteArchive} paquete(s) faltante(s) y ${counters.pull.errors} error(es).`,
            recommendedAction: 'Resuelve los paquetes faltantes desde el dispositivo origen y vuelve a sincronizar.',
          });
        }
      }

      counters.consistency.finalCursor = this.db.getSetting<number>('syncLastSequence') ?? initialCursor;
      counters.consistency.pendingOperations = (
        this.db.db.prepare("SELECT COUNT(*) as c FROM sync_outbox WHERE status != 'confirmed'").get() as { c: number }
      ).c;

      const hasFatalPull = counters.pull.errors > 0 && counters.pull.materialized === 0 && counters.push.confirmed === 0;
      const hasAnyIssue =
        counters.push.errors > 0 ||
        counters.pull.errors > 0 ||
        counters.pull.missingRemoteArchive > 0 ||
        counters.consistency.conflicts > 0;

      const finalStatus: SyncSessionStatus = hasFatalPull
        ? 'failed'
        : counters.pull.missingRemoteArchive > 0
          ? 'requires_reconciliation'
          : hasAnyIssue
            ? 'partial'
            : 'completed';

      const summaryText =
        finalStatus === 'completed' && counters.push.confirmed === 0 && counters.pull.materialized === 0
          ? 'Sin cambios pendientes.'
          : `Subidos: ${counters.push.confirmed}/${counters.push.pending}, Materializados: ${counters.pull.materialized}/${counters.pull.detected}, Sin ZIP remoto: ${counters.pull.missingRemoteArchive}, Errores: ${counters.push.errors + counters.pull.errors}.`;

      if (finalStatus === 'completed') {
        this.db.setSetting('syncLastSyncedAt', new Date().toISOString());
        this.db.setSetting('syncLastError', null);
        this.db.setSetting('syncLastErrorCode', null);
      } else {
        this.db.setSetting('syncLastError', lastErrorMsg);
        this.db.setSetting('syncLastErrorCode', lastErrorCode);
      }

      const rec = this.finalizeSession({
        id: sessionId,
        correlationId,
        direction,
        status: finalStatus,
        summaryText,
        uploaded: uploadedItems,
        downloaded: downloadedItems,
        counters,
        conflictsCount: counters.consistency.conflicts,
        errorCode: lastErrorCode,
        errorMessage: lastErrorMsg,
        startedAt,
        finishedAt: new Date().toISOString(),
      });

      this.obs.emit({
        level: finalStatus === 'completed' ? 'INFO' : 'WARN',
        component: 'sync',
        event: direction === 'pull' ? 'PULL_COMPLETED' : 'PUSH_COMPLETED',
        category: 'sync',
        correlationId,
        sessionId,
        stage: 'complete',
        status: finalStatus === 'completed' ? 'ok' : 'partial',
        errorCode: lastErrorCode,
        message: summaryText,
        context: { counters },
      });

      return {
        pushed: counters.push.confirmed,
        pulledResources: counters.pull.materialized,
        conflicts: counters.consistency.conflicts,
        latestSequence: counters.consistency.finalCursor,
        session: rec,
      };
    } catch (err) {
      const classified = classifyNetworkError(err);
      const rawMsg = err instanceof Error ? err.message : String(err);
      const codeMatch = rawMsg.match(/^([A-Z_]+):\s*(.*)$/);
      const errCode = codeMatch ? codeMatch[1] : classified.code;
      const errMsg = codeMatch ? codeMatch[2] : classified.message;

      this.db.setSetting('syncLastError', errMsg);
      this.db.setSetting('syncLastErrorCode', errCode);

      this.finalizeSession({
        id: sessionId,
        correlationId,
        direction,
        status: 'failed',
        summaryText: errMsg,
        uploaded: uploadedItems,
        downloaded: downloadedItems,
        counters,
        conflictsCount: counters.consistency.conflicts,
        errorCode: errCode,
        errorMessage: errMsg,
        startedAt,
        finishedAt: new Date().toISOString(),
      });

      this.obs.emit({
        level: 'ERROR',
        component: 'sync',
        event: direction === 'pull' ? 'PULL_FAILED' : 'PUSH_FAILED',
        category: 'sync',
        correlationId,
        sessionId,
        stage: 'error',
        status: 'failed',
        errorCode: errCode,
        message: errMsg,
        recommendedAction: classified.action,
      });

      throw new Error(errMsg);
    }
  }

  /** Consistency Matrix evaluation for a single resource (all 8 matrix states). */
  async diagnoseResource(resourceId: string, checkRemote = false): Promise<ResourceDiagnosticReport> {
    const localRes = this.resourceEngine.getResourceById(resourceId);
    const localIntegrity = this.resourceEngine.verifyLocalResourceIntegrity(resourceId);
    const outbox = this.db.db
      .prepare("SELECT status, last_error_code, last_error FROM sync_outbox WHERE entity_type = 'resource' AND entity_id = ? LIMIT 1")
      .get(resourceId) as { status: OutboxStatus; last_error_code: string | null; last_error: string | null } | undefined;

    let remoteRow = this.db.db
      .prepare('SELECT * FROM remote_archive_state WHERE resource_id = ?')
      .get(resourceId) as Record<string, unknown> | undefined;

    let checkedRemote = Boolean(remoteRow);
    if (checkRemote) {
      const cloudUrl = this.getCloudUrl();
      const session = this.getInternalAuthSession();
      if (cloudUrl && session.mode === 'remote' && session.token) {
        try {
          const token = await this.ensureFreshAccessToken(session);
          const catalog = await this.fetchRemoteCatalog(cloudUrl, token, randomUUID());
          const found = catalog.items.find((i) => i.resourceId === resourceId && !i.deleted);
          checkedRemote = true;
          if (found) {
            this.upsertRemoteArchiveState({
              resourceId,
              remoteVersion: found.version,
              remoteRevision: found.revision,
              archiveSha256: found.archiveSha256,
              archiveSize: found.archiveSize,
              hasArchive: found.hasArchive,
              lastConfirmedAt: found.hasArchive ? found.updatedAt : null,
              lastErrorCode: found.hasArchive ? null : 'REMOTE_ARCHIVE_MISSING',
              lastError: found.hasArchive ? null : 'Solo existen metadatos remotos sin paquete ZIP.',
            });
          } else {
            this.upsertRemoteArchiveState({
              resourceId,
              remoteVersion: null,
              remoteRevision: null,
              archiveSha256: null,
              archiveSize: 0,
              hasArchive: false,
              lastErrorCode: null,
              lastError: null,
            });
          }
          remoteRow = this.db.db
            .prepare('SELECT * FROM remote_archive_state WHERE resource_id = ?')
            .get(resourceId) as Record<string, unknown> | undefined;
        } catch {
          // keep cached state if offline
        }
      }
    }

    const hasSqlite = localIntegrity.hasSqliteRecord;
    const hasFiles = localIntegrity.integrityVerified;
    const hasRemoteZip = Boolean(remoteRow && Number(remoteRow['has_archive']) === 1);
    const hasRemoteMetadata = Boolean(remoteRow && remoteRow['remote_version']);
    const orphanDirs = this.resourceEngine.scanUnregisteredLocalDirs();
    const hasOrphanFiles = orphanDirs.some((d) => d.resourceId === resourceId);

    let consistencyState: ResourceConsistencyState;
    let recommendedAction: string | null = null;

    if (hasSqlite && hasFiles && hasRemoteZip) {
      consistencyState =
        remoteRow && String(remoteRow['remote_version']) === localIntegrity.version
          ? 'backed_up'
          : 'requires_reconciliation';
      if (consistencyState === 'requires_reconciliation') {
        recommendedAction = 'La versión local difiere de la remota. Ejecuta una reconciliación o sincronización.';
      }
    } else if (hasSqlite && hasFiles && !hasRemoteZip) {
      consistencyState = 'local_only_unbacked';
      recommendedAction =
        localRes?.syncPolicy === 'remote-authorized'
          ? 'Disponible localmente pero sin respaldo ZIP remoto. Ejecuta "Subir respaldo".'
          : 'Recurso configurado como local-only.';
    } else if (hasSqlite && !hasFiles && hasRemoteZip) {
      consistencyState = 'local_incomplete_recoverable';
      recommendedAction = 'Faltan archivos locales pero existe ZIP remoto. Ejecuta "Recuperar desde la nube".';
    } else if (hasSqlite && !hasFiles && !hasRemoteZip) {
      consistencyState = 'local_incomplete_unbacked';
      recommendedAction = 'Registro local incompleto sin respaldo remoto. Reimporta el recurso desde su fuente original.';
    } else if (!hasSqlite && !hasOrphanFiles && hasRemoteZip) {
      consistencyState = 'remote_available_for_download';
      recommendedAction = 'Disponible en la nube para descarga y materialización local.';
    } else if (!hasSqlite && !hasOrphanFiles && hasRemoteMetadata && !hasRemoteZip) {
      consistencyState = 'remote_metadata_only';
      recommendedAction = 'Solo existen metadatos remotos sin ZIP. Sube el paquete desde el dispositivo origen.';
    } else if (!hasSqlite && hasOrphanFiles && !hasRemoteZip) {
      consistencyState = 'unregistered_local_files';
      recommendedAction = 'Archivos locales presentes sin registro SQLite. Ejecuta reconciliación local.';
    } else if (!hasSqlite && hasOrphanFiles && hasRemoteZip) {
      consistencyState = 'requires_reconciliation';
      recommendedAction = 'Archivos locales no registrados con ZIP remoto disponible. Reconcilia para restaurar el registro.';
    } else {
      consistencyState = 'missing';
    }

    return {
      resourceId,
      slug: localRes?.slug ?? resourceId,
      displayName: localRes?.displayName ?? resourceId,
      organizationId: localRes?.organizationId ?? '',
      syncPolicy: localRes?.syncPolicy ?? 'local-only',
      consistencyState,
      local: localIntegrity,
      remote: {
        checked: checkedRemote,
        hasMetadata: hasRemoteMetadata,
        hasArchive: hasRemoteZip,
        version: remoteRow?.['remote_version'] ? String(remoteRow['remote_version']) : null,
        revision: remoteRow?.['remote_revision'] != null ? Number(remoteRow['remote_revision']) : null,
        archiveSize: remoteRow?.['archive_size'] != null ? Number(remoteRow['archive_size']) : null,
        archiveSha256: remoteRow?.['archive_sha256'] ? String(remoteRow['archive_sha256']) : null,
        lastConfirmedAt: remoteRow?.['last_confirmed_at'] ? String(remoteRow['last_confirmed_at']) : null,
        lastRecoveryVerifiedAt: remoteRow?.['last_recovery_verified_at']
          ? String(remoteRow['last_recovery_verified_at'])
          : null,
        exceedsSizeLimit:
          (remoteRow?.['archive_size'] != null && Number(remoteRow['archive_size']) > SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES) ||
          localIntegrity.totalLocalBytes > SYNC_LIMITS.MAX_UNCOMPRESSED_BYTES,
      },
      pendingOutboxStatus: outbox?.status ?? null,
      lastErrorCode: outbox?.last_error_code ?? (remoteRow?.['last_error_code'] ? String(remoteRow['last_error_code']) : null),
      lastErrorMessage: outbox?.last_error ?? (remoteRow?.['last_error'] ? String(remoteRow['last_error']) : null),
      recommendedAction,
    };
  }

  /** Download & verify remote ZIP integrity and safe extraction WITHOUT modifying local installations. */
  async verifyRemoteBackup(resourceId: string): Promise<{
    verified: boolean;
    archiveSize: number;
    archiveSha256: string | null;
    fileCount: number;
    errorCode: string | null;
    message: string;
  }> {
    const cloudUrl = this.getCloudUrl();
    const session = this.getInternalAuthSession();
    if (!cloudUrl || session.mode !== 'remote' || !session.token) {
      return { verified: false, archiveSize: 0, archiveSha256: null, fileCount: 0, errorCode: 'AUTHENTICATION_EXPIRED', message: 'Inicia sesión para verificar el respaldo remoto.' };
    }
    const token = await this.ensureFreshAccessToken(session);
    const correlationId = randomUUID();

    const dlRes = await this.fetchWithRetry(
      `${cloudUrl}/api/sync/archives/${encodeURIComponent(resourceId)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Correlation-Id': correlationId,
        },
      }
    );

    if (dlRes.status === 404) {
      this.upsertRemoteArchiveState({
        resourceId,
        remoteVersion: null,
        remoteRevision: null,
        archiveSha256: null,
        archiveSize: 0,
        hasArchive: false,
        lastErrorCode: 'REMOTE_ARCHIVE_MISSING',
        lastError: 'No existe paquete ZIP remoto para este recurso.',
      });
      return {
        verified: false,
        archiveSize: 0,
        archiveSha256: null,
        fileCount: 0,
        errorCode: 'REMOTE_ARCHIVE_MISSING',
        message: 'No existe paquete ZIP remoto para este recurso.',
      };
    }

    if (!dlRes.ok) {
      return {
        verified: false,
        archiveSize: 0,
        archiveSha256: null,
        fileCount: 0,
        errorCode: 'NETWORK_UNAVAILABLE',
        message: `Error HTTP ${dlRes.status} al verificar respaldo remoto.`,
      };
    }

    const buf = Buffer.from(await dlRes.arrayBuffer());
    const expectedSha = (dlRes.headers.get('x-archive-sha256') || '').toLowerCase();
    const actualSha = sha256Buffer(buf);
    if (expectedSha && expectedSha !== actualSha) {
      return {
        verified: false,
        archiveSize: buf.length,
        archiveSha256: actualSha,
        fileCount: 0,
        errorCode: 'ARCHIVE_HASH_MISMATCH',
        message: 'El hash SHA-256 del ZIP remoto no coincide.',
      };
    }

    const extracted = await extractZipSafely(buf, this.config, {
      maxZipBytes: SYNC_LIMITS.MAX_COMPRESSED_ZIP_BYTES,
      maxExtractedBytes: SYNC_LIMITS.MAX_UNCOMPRESSED_BYTES,
      maxSingleFileBytes: SYNC_LIMITS.MAX_SINGLE_FILE_BYTES,
      maxZipFiles: SYNC_LIMITS.MAX_FILES_PER_PACKAGE,
    });

    const now = new Date().toISOString();
    this.upsertRemoteArchiveState({
      resourceId,
      remoteVersion: dlRes.headers.get('x-resource-version'),
      remoteRevision: Number(dlRes.headers.get('x-resource-revision') || 1),
      archiveSha256: actualSha,
      archiveSize: buf.length,
      hasArchive: true,
      lastConfirmedAt: now,
      lastRecoveryVerifiedAt: now,
      lastErrorCode: null,
      lastError: null,
    });

    this.obs.emit({
      component: 'sync-diagnostics',
      event: 'REMOTE_BACKUP_VERIFIED',
      category: 'diagnostics',
      correlationId,
      resourceId,
      stage: 'verify_remote',
      status: 'ok',
      bytesProcessed: buf.length,
      message: `Respaldo remoto recuperable verificado (${buf.length} B, ${extracted.files.length} archivos).`,
    });

    return {
      verified: true,
      archiveSize: buf.length,
      archiveSha256: actualSha,
      fileCount: extracted.files.length,
      errorCode: null,
      message: `Respaldo ZIP verificado correctamente (${extracted.files.length} archivos recuperables).`,
    };
  }

  /** Reconcile local orphan files (files without SQLite), missing remote ZIPs, and historical cursors. */
  async reconcile(): Promise<{
    rebuiltFromLocalFiles: number;
    queuedForPush: number;
    recoveredFromRemote: number;
    metadataOnlyDetected: number;
    session: SyncSessionRecord | null;
  }> {
    let rebuiltFromLocalFiles = 0;

    // 1. Reconstruct unregistered local files in versionsDir preserving resourceId
    const orphans = this.resourceEngine.scanUnregisteredLocalDirs();
    const defaultOrg = this.db.db
      .prepare("SELECT id FROM organizations WHERE kind = 'personal' ORDER BY created_at ASC LIMIT 1")
      .get() as { id: string } | undefined;

    if (defaultOrg) {
      for (const orphan of orphans) {
        const latestVer = orphan.versions.sort().at(-1);
        if (!latestVer) continue;
        try {
          const files = collectDirectoryFiles(join(orphan.path, latestVer));
          this.resourceEngine.importResource({
            organizationId: defaultOrg.id,
            resourceId: orphan.resourceId,
            files,
            version: latestVer,
            provenance: 'local-reconciliation',
            skipOutbox: false,
          });
          rebuiltFromLocalFiles++;
        } catch {
          // skip unreadable orphan
        }
      }
    }

    // 2. If authenticated remotely, run full sync (which auto-detects Windows missing-ZIP & macOS metadata-only & SQLite-without-files)
    const status = this.getStatus();
    if (!status.authenticated || !status.cloudUrl) {
      return {
        rebuiltFromLocalFiles,
        queuedForPush: 0,
        recoveredFromRemote: 0,
        metadataOnlyDetected: 0,
        session: null,
      };
    }

    const syncRes = await this.runManualSync('both');
    return {
      rebuiltFromLocalFiles,
      queuedForPush: syncRes.session.counters.push.confirmed,
      recoveredFromRemote: syncRes.session.counters.pull.materialized,
      metadataOnlyDetected: syncRes.session.counters.pull.missingRemoteArchive,
      session: syncRes.session,
    };
  }

  /** Combined local & remote storage breakdown. */
  async getStorageOverview(): Promise<StorageOverview> {
    const dbBytes = existsSync(this.config.dbPath) ? statSync(this.config.dbPath).size : 0;
    const objectsBytes = getDirBytes(this.config.objectsDir);
    const versionsBytes = getDirBytes(this.config.versionsDir);
    const logsBytes = this.obs.getLogsDirBytes();
    const stagingBytes = getDirBytes(this.config.stagingDir);
    const logCfg = this.obs.getConfig();

    const versionsCount = (
      this.db.db.prepare('SELECT COUNT(*) as c FROM resource_versions').get() as { c: number }
    ).c;

    // Versions that are neither latest_version nor used by any installation or working copy
    const unreferencedVersionsCount = (
      this.db.db
        .prepare(
          `SELECT COUNT(*) as c FROM resource_versions rv
           JOIN resources r ON r.id = rv.resource_id
           WHERE rv.version != r.latest_version
             AND NOT EXISTS (SELECT 1 FROM installations i WHERE i.resource_id = rv.resource_id AND i.version = rv.version)
             AND NOT EXISTS (SELECT 1 FROM working_copies w WHERE w.resource_id = rv.resource_id AND w.base_version = rv.version)`
        )
        .get() as { c: number }
    ).c;

    let remote: RemoteStorageOverview | null = null;
    let remoteError: string | null = null;

    const cloudUrl = this.getCloudUrl();
    const session = this.getInternalAuthSession();
    if (cloudUrl && session.mode === 'remote' && session.token) {
      try {
        const token = await this.ensureFreshAccessToken(session);
        const res = await this.fetchWithRetry(`${cloudUrl}/api/sync/storage`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          remote = (await res.json()) as RemoteStorageOverview;
        } else {
          remoteError = `Error HTTP ${res.status} consultando almacenamiento remoto.`;
        }
      } catch (err) {
        remoteError = err instanceof Error ? err.message : String(err);
      }
    }

    // Cleanup any leftover staging temp files
    try {
      if (existsSync(this.config.stagingDir)) {
        for (const f of readdirSync(this.config.stagingDir)) {
          rmSync(join(this.config.stagingDir, f), { recursive: true, force: true });
        }
      }
    } catch {
      // ignore
    }

    return {
      local: {
        dbBytes,
        objectsBytes,
        versionsBytes,
        logsBytes,
        stagingBytes,
        totalBytes: dbBytes + objectsBytes + versionsBytes + logsBytes + stagingBytes,
        logRetentionDays: logCfg.retentionDays,
        logBudgetBytes: logCfg.budgetBytes,
        versionsCount,
        unreferencedVersionsCount,
      },
      remote,
      remoteError,
      limits: SYNC_LIMITS,
    };
  }
}
