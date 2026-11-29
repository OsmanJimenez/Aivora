export interface AuthSession {
  mode: 'local' | 'remote';
  token: string | null;
  expiresAt: string | null;
  user: {
    id: string;
    email: string;
    name: string;
  } | null;
}

export interface SyncOutboxOperation {
  operationId: string;
  entityType: 'organization' | 'resource' | 'resource_version';
  entityId: string;
  action: 'upsert' | 'delete';
  baseRevision: number;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface SyncPushRequest {
  deviceId: string;
  deviceName: string;
  appVersion: string;
  operations: SyncOutboxOperation[];
}

export interface SyncPushItemResult {
  operationId: string;
  status: 'applied' | 'duplicate' | 'conflict' | 'rejected';
  newRevision?: number;
  serverSnapshot?: Record<string, unknown>;
  reason?: string;
}

export interface SyncPushResponse {
  results: SyncPushItemResult[];
  latestSequence: number;
}

export interface SyncPullResponse {
  since: number;
  latestSequence: number;
  hasMore: boolean;
  requiresFullResync: boolean;
  organizations: Record<string, unknown>[];
  resources: Record<string, unknown>[];
  versions: Record<string, unknown>[];
}

export interface SyncStatusOverview {
  cloudUrl: string | null;
  authenticated: boolean;
  ownerEmail: string | null;
  deviceId: string;
  lastSequence: number;
  lastSyncedAt: string | null;
  pendingOutboxCount: number;
  conflictsCount: number;
  state: 'idle' | 'unconfigured' | 'offline' | 'syncing' | 'completed' | 'conflict' | 'error';
  lastError: string | null;
}

export const AIVORA_SYNC_PROTOCOL_VERSION = 1;
export const AIVORA_APP_VERSION = '1.0.0';

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidResourceSlug(slug: string): boolean {
  return slug.length >= 1 && slug.length <= 64 && SLUG_REGEX.test(slug);
}

export function slugify(input: string): string {
  const cleaned = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'resource';
}
