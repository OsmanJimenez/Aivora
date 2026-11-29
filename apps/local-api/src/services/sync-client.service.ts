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

  logout(): void {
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

    // Trazena-style dual-mode auth: if no remote API URL is configured, sign into local vault mode seamlessly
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

    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, password }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Error de autenticación remota (${res.status}): ${errBody}`);
    }

    const data = (await res.json()) as {
      mode: 'remote' | 'local_only';
      token?: string;
      expiresAt?: string;
      user?: { id: string; email: string; name: string };
    };

    const session: AuthSession =
      data.mode === 'remote' && data.token && data.user
        ? {
            mode: 'remote',
            token: data.token,
            expiresAt: data.expiresAt ?? null,
            user: data.user,
          }
        : {
            mode: 'local',
            token: null,
            expiresAt: null,
            user: {
              id: `local-${cleanEmail}`,
              email: cleanEmail,
              name: cleanEmail.split('@')[0] || 'Usuario local',
            },
          };

    this.db.setSetting('authSession', session);
    this.db.logOperation(
      'auth.login',
      'completed',
      session.mode === 'remote'
        ? `Propietario autenticado (${session.user?.email})`
        : `Modo bóveda local activo (${cleanEmail})`
    );
    return session;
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

    const deviceId = this.db.getSetting<string>('deviceId') ?? 'local-device';
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.token}`,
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

        const operations: SyncOutboxOperation[] = outboxRows.map((r) => ({
          operationId: String(r.operation_id),
          entityType: r.entity_type as SyncOutboxOperation['entityType'],
          entityId: String(r.entity_id),
          action: r.action as 'upsert' | 'delete',
          baseRevision: Number(r.base_revision),
          payload: JSON.parse(String(r.payload_json)),
          createdAt: String(r.created_at),
        }));

        if (operations.length > 0) {
          const pushRes = await fetch(`${cloudUrl}/api/sync/push`, {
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
