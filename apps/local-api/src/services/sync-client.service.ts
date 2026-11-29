import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';
import {
  AIVORA_APP_VERSION,
  type AuthSession,
  type SyncOutboxOperation,
  type SyncPullResponse,
  type SyncPushResponse,
  type SyncStatusOverview,
} from '@aivora/contracts';
import type { LocalDatabase } from '../db/database.js';

export interface SyncSessionItem {
  entityId: string;
  label: string;
  action: string;
}

export interface SyncSessionRecord {
  id: string;
  direction: 'push' | 'pull' | 'both';
  status: 'completed' | 'partial_conflict' | 'error';
  uploaded: SyncSessionItem[];
  downloaded: SyncSessionItem[];
  conflictsCount: number;
  errorMessage: string | null;
  finishedAt: string;
}

export class SyncClientService {
  constructor(private readonly db: LocalDatabase) {}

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

  getAuthSession(): AuthSession {
    return (
      this.db.getSetting<AuthSession>('authSession') ?? {
        mode: 'local',
        token: null,
        expiresAt: null,
        user: null,
      }
    );
  }

  private async fetchWithRetry(url: string, init: RequestInit, attempts = 3): Promise<Response> {
    let lastError: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        return await fetch(url, init);
      } catch (err) {
        lastError = err;
        if (i < attempts - 1) {
          await new Promise((r) => setTimeout(r, 350 * (i + 1)));
        }
      }
    }
    const causeMsg =
      lastError instanceof Error && 'cause' in lastError && lastError.cause instanceof Error
        ? lastError.cause.message
        : lastError instanceof Error
          ? lastError.message
          : 'error de red';
    throw new Error(`No se pudo conectar con ${new URL(url).hostname} (${causeMsg}). Reintenta en unos segundos.`);
  }

  private getIdentraUrl(): string {
    return (process.env['IDENTRA_API_URL'] || 'https://identra-api.osmanjimenez.dev')
      .trim()
      .replace(/\/+$/, '');
  }

  logout(): void {
    const refreshToken = this.db.getSetting<string>('identraRefreshToken');
    if (refreshToken) {
      fetch(`${this.getIdentraUrl()}/api/v1/auth/logout`, {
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
    this.db.logOperation('auth.logout', 'completed', 'Sesión cerrada');
  }

  async login(email: string, password: string, cloudApiUrl?: string): Promise<AuthSession> {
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
      this.db.logOperation('auth.login', 'completed', `Sesión local iniciada (${cleanEmail})`);
      return localSession;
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
        errData.detail || errData.title || 'Credenciales inválidas o cuenta sin acceso a Aivora en Identra.',
      );
    }

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Error de autenticación en Identra (${res.status}): ${errBody}`);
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
    this.db.logOperation(
      'auth.login',
      'completed',
      `Propietario autenticado vía Identra (${session.user?.email})`,
    );
    return session;
  }

  private async ensureFreshAccessToken(session: AuthSession): Promise<string> {
    if (session.token && session.expiresAt && Date.parse(session.expiresAt) - Date.now() > 60_000) {
      return session.token;
    }

    const refreshToken = this.db.getSetting<string>('identraRefreshToken');
    if (!refreshToken) {
      throw new Error('Tu sesión de Identra expiró. Inicia sesión nuevamente.');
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
      throw new Error('Tu sesión de Identra fue revocada o expiró. Inicia sesión nuevamente.');
    }

    const data = (await res.json()) as {
      accessToken: string;
      expiresAt: string;
      refreshToken?: string;
    };
    if (data.refreshToken) {
      this.db.setSetting('identraRefreshToken', data.refreshToken);
    }
    const updated: AuthSession = {
      ...session,
      token: data.accessToken,
      expiresAt: data.expiresAt,
    };
    this.db.setSetting('authSession', updated);
    return data.accessToken;
  }

  listSessions(): SyncSessionRecord[] {
    const rows = this.db.db
      .prepare('SELECT * FROM sync_sessions ORDER BY finished_at DESC LIMIT 25')
      .all() as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      direction: r.direction as SyncSessionRecord['direction'],
      status: r.status as SyncSessionRecord['status'],
      uploaded: JSON.parse(String(r.uploaded_json || '[]')),
      downloaded: JSON.parse(String(r.downloaded_json || '[]')),
      conflictsCount: Number(r.conflicts_count ?? 0),
      errorMessage: r.error_message ? String(r.error_message) : null,
      finishedAt: String(r.finished_at),
    }));
  }

  private recordSession(session: Omit<SyncSessionRecord, 'id' | 'finishedAt'>): SyncSessionRecord {
    const id = randomUUID();
    const finishedAt = new Date().toISOString();
    this.db.db
      .prepare(
        `INSERT INTO sync_sessions (
          id, direction, status, uploaded_json, downloaded_json, conflicts_count, error_message, finished_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        session.direction,
        session.status,
        JSON.stringify(session.uploaded),
        JSON.stringify(session.downloaded),
        session.conflictsCount,
        session.errorMessage,
        finishedAt
      );
    return { id, ...session, finishedAt };
  }

  getStatus(): SyncStatusOverview & { deviceName: string; session: AuthSession } {
    const cloudUrl = this.getCloudUrl();
    const session = this.getAuthSession();
    const deviceId = this.db.getSetting<string>('deviceId') ?? 'local-device';
    const deviceName = this.getDeviceName();
    const lastSequence = this.db.getSetting<number>('syncLastSequence') ?? 0;
    const lastSyncedAt = this.db.getSetting<string>('syncLastSyncedAt');
    const lastError = this.db.getSetting<string>('syncLastError');

    const pendingOutboxCount = (
      this.db.db.prepare('SELECT COUNT(*) as c FROM sync_outbox').get() as { c: number }
    ).c;
    const conflictsCount = (
      this.db.db.prepare('SELECT COUNT(*) as c FROM sync_conflicts WHERE resolved = 0').get() as {
        c: number;
      }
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
      authenticated: session.mode === 'remote' && Boolean(session.token),
      ownerEmail: session.user?.email ?? null,
      deviceId,
      deviceName,
      session,
      lastSequence,
      lastSyncedAt,
      pendingOutboxCount,
      conflictsCount,
      state,
      lastError,
    };
  }

  async runManualSync(direction: 'push' | 'pull' | 'both' = 'both'): Promise<{
    pushed: number;
    pulledResources: number;
    conflicts: number;
    latestSequence: number;
    session: SyncSessionRecord;
  }> {
    const cloudUrl = this.getCloudUrl();
    const session = this.getAuthSession();
    if (!cloudUrl) {
      throw new Error('API remota no configurada. Configura la URL del Worker de Cloudflare o trabaja en modo local.');
    }
    if (session.mode !== 'remote' || !session.token) {
      throw new Error('Inicia sesión como propietario autorizado para subir o bajar cambios con Cloudflare.');
    }

    const freshToken = await this.ensureFreshAccessToken(session);
    const deviceId = this.db.getSetting<string>('deviceId') ?? 'local-device';
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${freshToken}`,
    };

    const uploadedItems: SyncSessionItem[] = [];
    const downloadedItems: SyncSessionItem[] = [];
    let conflicts = 0;
    let latestSequence = this.db.getSetting<number>('syncLastSequence') ?? 0;

    try {
      // 1. Push (Subir cambios)
      if (direction === 'push' || direction === 'both') {
        const outboxRows = this.db.db
          .prepare('SELECT * FROM sync_outbox ORDER BY created_at ASC LIMIT 200')
          .all() as Record<string, unknown>[];

        const operations: SyncOutboxOperation[] = outboxRows.map((r) => {
          const entityType = r.entity_type as SyncOutboxOperation['entityType'];
          const entityId = String(r.entity_id);
          let payload = JSON.parse(String(r.payload_json)) as Record<string, unknown>;

          if (entityType === 'resource' && r.action === 'upsert') {
            const resRow = this.db.db
              .prepare('SELECT * FROM resources WHERE id = ?')
              .get(entityId) as Record<string, unknown> | undefined;
            if (resRow) {
              const orgRow = this.db.db
                .prepare('SELECT id, slug, name, description, kind FROM organizations WHERE id = ?')
                .get(String(resRow.organization_id)) as Record<string, unknown> | undefined;
              payload = {
                ...payload,
                organizationId: String(resRow.organization_id),
                organization: orgRow
                  ? {
                      id: String(orgRow.id),
                      slug: String(orgRow.slug),
                      name: String(orgRow.name),
                      description: String(orgRow.description ?? ''),
                      kind: String(orgRow.kind ?? 'personal'),
                    }
                  : undefined,
                type: String(resRow.type),
                slug: String(resRow.slug),
                displayName: String(resRow.display_name),
                description: String(resRow.description ?? ''),
                latestVersion: String(resRow.latest_version),
                tags: JSON.parse(String(resRow.tags_json || '[]')),
                license: String(resRow.license ?? 'UNSPECIFIED'),
                classification: String(resRow.classification ?? 'private'),
                metadata: JSON.parse(String(resRow.metadata_json || '{}')),
              };
            }
          }

          return {
            operationId: String(r.operation_id),
            entityType,
            entityId,
            action: r.action as 'upsert' | 'delete',
            baseRevision: Number(r.base_revision),
            payload,
            createdAt: String(r.created_at),
          };
        });

        if (operations.length > 0) {
          const pushRes = await this.fetchWithRetry(`${cloudUrl}/api/sync/push`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              deviceId,
              deviceName: this.getDeviceName(),
              appVersion: AIVORA_APP_VERSION,
              operations,
            }),
          });

          if (!pushRes.ok) {
            throw new Error(`Error al subir cambios (${pushRes.status})`);
          }

          const pushData = (await pushRes.json()) as SyncPushResponse;
          latestSequence = Math.max(latestSequence, pushData.latestSequence);

          for (const item of pushData.results) {
            const orig = operations.find((o) => o.operationId === item.operationId);
            if (item.status === 'applied' || item.status === 'duplicate') {
              this.db.db.prepare('DELETE FROM sync_outbox WHERE operation_id = ?').run(item.operationId);
              if (orig) {
                uploadedItems.push({
                  entityId: orig.entityId,
                  label: String(orig.payload['slug'] || orig.entityId),
                  action: orig.action,
                });
              }
            } else if (item.status === 'conflict') {
              conflicts++;
              if (orig) {
                this.db.db
                  .prepare(
                    `INSERT OR IGNORE INTO sync_conflicts (
                      id, entity_type, entity_id, local_payload_json, server_payload_json, reason, resolved, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
                  )
                  .run(
                    item.operationId,
                    orig.entityType,
                    orig.entityId,
                    JSON.stringify(orig.payload),
                    JSON.stringify(item.serverSnapshot ?? {}),
                    item.reason ?? 'Conflicto de revisión remota',
                    new Date().toISOString()
                  );
              }
            }
          }
        }
      }

      // 2. Pull (Bajar cambios)
      if (direction === 'pull' || direction === 'both') {
        const since = this.db.getSetting<number>('syncLastSequence') ?? 0;
        const pullRes = await fetch(`${cloudUrl}/api/sync/pull?since=${since}&limit=100`, {
          headers,
        });

        if (!pullRes.ok) {
          throw new Error(`Error al bajar cambios (${pullRes.status})`);
        }

        const pullData = (await pullRes.json()) as SyncPullResponse;
        latestSequence = Math.max(latestSequence, pullData.latestSequence);
        for (const r of pullData.resources) {
          downloadedItems.push({
            entityId: String(r['id'] ?? ''),
            label: String(r['display_name'] ?? r['slug'] ?? 'recurso'),
            action: 'pull',
          });
        }
      }

      this.db.setSetting('syncLastSequence', latestSequence);
      this.db.setSetting('syncLastSyncedAt', new Date().toISOString());
      this.db.setSetting('syncLastError', null);

      const rec = this.recordSession({
        direction,
        status: conflicts > 0 ? 'partial_conflict' : 'completed',
        uploaded: uploadedItems,
        downloaded: downloadedItems,
        conflictsCount: conflicts,
        errorMessage: null,
      });

      this.db.logOperation(
        `sync.${direction}`,
        'completed',
        `Sync (${direction}): ${uploadedItems.length} subidos, ${downloadedItems.length} bajados`
      );

      return {
        pushed: uploadedItems.length,
        pulledResources: downloadedItems.length,
        conflicts,
        latestSequence,
        session: rec,
      };
    } catch (err) {
      const msg = (err as Error).message;
      this.db.setSetting('syncLastError', msg);
      this.recordSession({
        direction,
        status: 'error',
        uploaded: uploadedItems,
        downloaded: downloadedItems,
        conflictsCount: conflicts,
        errorMessage: msg,
      });
      this.db.logOperation(`sync.${direction}`, 'failed', msg);
      throw err;
    }
  }
}
