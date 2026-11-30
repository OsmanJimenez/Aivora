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

/** Strict sanitized DTO — NEVER contains access/refresh tokens or secrets. */
export interface SanitizedAuthSession {
  mode: 'local' | 'remote';
  authenticated: boolean;
  expiresAt: string | null;
  user: {
    id: string;
    email: string;
    name: string;
  } | null;
}

export const SYNC_LIMITS = {
  MAX_COMPRESSED_ZIP_BYTES: 1_000_000,
  MAX_UNCOMPRESSED_BYTES: 20_000_000,
  MAX_SINGLE_FILE_BYTES: 5_000_000,
  MAX_FILES_PER_PACKAGE: 1_000,
  MAX_ACTIVE_REMOTE_VERSIONS: 1,
  REMOTE_ZIP_BUDGET_BYTES: 400_000_000,
  QUOTA_WARN_RATIO: 0.7,
  QUOTA_HIGH_RATIO: 0.85,
  QUOTA_CRITICAL_RATIO: 0.95,
} as const;

export type SyncErrorCode =
  | 'NETWORK_UNAVAILABLE'
  | 'DNS_RESOLUTION_FAILED'
  | 'TLS_CERTIFICATE_UNTRUSTED'
  | 'AUTHENTICATION_EXPIRED'
  | 'AUTHORIZATION_DENIED'
  | 'PROTOCOL_UPGRADE_REQUIRED'
  | 'REMOTE_ARCHIVE_MISSING'
  | 'REMOTE_ARCHIVE_CORRUPTED'
  | 'ARCHIVE_TOO_LARGE'
  | 'STORAGE_QUOTA_EXCEEDED'
  | 'ARCHIVE_HASH_MISMATCH'
  | 'ARCHIVE_EXTRACTION_FAILED'
  | 'ARCHIVE_SECURITY_VALIDATION_FAILED'
  | 'RESOURCE_VALIDATION_FAILED'
  | 'SQLITE_WRITE_FAILED'
  | 'FILESYSTEM_WRITE_FAILED'
  | 'LOCAL_FILES_MISSING'
  | 'LOCAL_METADATA_MISSING'
  | 'VERSION_CONFLICT'
  | 'REVISION_CONFLICT'
  | 'CURSOR_INCONSISTENT'
  | 'OUTBOX_ACK_FAILED'
  | 'RECONCILIATION_REQUIRED';

export type SyncSessionStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'completed_with_warnings'
  | 'partial'
  | 'failed'
  | 'interrupted'
  | 'cancelled'
  | 'requires_reconciliation';

export type OutboxStatus =
  | 'pending'
  | 'prepared'
  | 'uploading'
  | 'awaiting_confirmation'
  | 'confirmed'
  | 'failed'
  | 'conflict'
  | 'blocked_by_quota';

export type ResourceConsistencyState =
  | 'backed_up'
  | 'local_only_unbacked'
  | 'local_incomplete_recoverable'
  | 'local_incomplete_unbacked'
  | 'remote_available_for_download'
  | 'remote_metadata_only'
  | 'unregistered_local_files'
  | 'requires_reconciliation'
  | 'missing';

export interface RemoteOrganizationSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: 'personal' | 'enterprise' | 'global-library';
  revision: number;
  deleted: boolean;
  updatedAt: string;
}

export interface RemoteCatalogEntry {
  resourceId: string;
  organizationId: string;
  type: 'skill' | 'archetype' | 'rule' | 'knowledge';
  slug: string;
  displayName: string;
  version: string;
  revision: number;
  hasArchive: boolean;
  archiveSha256: string | null;
  archiveSize: number;
  contentHash: string | null;
  deleted: boolean;
  updatedAt: string;
}

export interface RemoteCatalogResponse {
  protocolVersion: number;
  cursor: number;
  nextCursor: number | null;
  hasMore: boolean;
  latestSequence: number;
  organizations: RemoteOrganizationSummary[];
  items: RemoteCatalogEntry[];
}

export interface RemoteArchiveUploadResponse {
  status: 'applied' | 'idempotent';
  resourceId: string;
  organizationId: string;
  version: string;
  revision: number;
  archiveSha256: string;
  archiveSize: number;
  latestSequence: number;
  updatedAt: string;
}

export interface RemoteStorageOverview {
  usedArchiveBytes: number;
  budgetBytes: number;
  remainingBytes: number;
  usageRatio: number;
  alertLevel: 'ok' | 'warning' | 'high' | 'critical';
  activePackagesCount: number;
  averagePackageBytes: number;
  metadataOnlyCount: number;
  byOrganization: {
    organizationId: string;
    organizationName: string;
    packagesCount: number;
    usedBytes: number;
  }[];
  byResource: {
    resourceId: string;
    organizationId: string;
    slug: string;
    displayName: string;
    version: string;
    archiveSize: number;
    hasArchive: boolean;
    updatedAt: string;
  }[];
}

export type ObservabilityLogLevel = 'TRACE' | 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';

export interface StructuredLogEntry {
  id: string;
  timestamp: string;
  level: ObservabilityLogLevel;
  component: string;
  event: string;
  category: string;
  operationId: string | null;
  correlationId: string | null;
  sessionId: string | null;
  deviceId: string;
  resourceId: string | null;
  organizationId: string | null;
  version: string | null;
  revision: number | null;
  stage: string | null;
  status: string;
  durationMs: number | null;
  bytesProcessed: number | null;
  errorCode: SyncErrorCode | string | null;
  message: string;
  context: Record<string, unknown>;
  recommendedAction: string | null;
}

export interface StructuredLogQueryResult {
  items: StructuredLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface SyncTimelineStep {
  id: string;
  timestamp: string;
  stage: string;
  event: string;
  status: 'ok' | 'failed' | 'pending' | 'skipped' | 'retried' | 'partial';
  resourceId: string | null;
  durationMs: number | null;
  bytesProcessed: number | null;
  errorCode: string | null;
  message: string;
  recommendedAction: string | null;
  context: Record<string, unknown>;
}

export interface SyncSessionCounters {
  push: {
    pending: number;
    prepared: number;
    transferred: number;
    confirmed: number;
    bytesTransferred: number;
    errors: number;
  };
  pull: {
    detected: number;
    downloaded: number;
    verified: number;
    materialized: number;
    sqliteApplied: number;
    filesRecovered: number;
    missingRemoteArchive: number;
    errors: number;
  };
  consistency: {
    initialCursor: number;
    finalCursor: number;
    conflicts: number;
    inconsistencies: number;
    pendingOperations: number;
  };
}

export interface SyncSessionItem {
  entityId: string;
  label: string;
  action: string;
  version?: string;
  revision?: number;
  archiveSize?: number;
  status?: 'ok' | 'failed' | 'missing_archive' | 'conflict' | 'skipped';
  errorCode?: string | null;
}

export interface SyncSessionRecord {
  id: string;
  correlationId: string;
  direction: 'push' | 'pull' | 'both' | 'reconcile';
  status: SyncSessionStatus;
  summaryText: string;
  uploaded: SyncSessionItem[];
  downloaded: SyncSessionItem[];
  counters: SyncSessionCounters;
  conflictsCount: number;
  errorCode: string | null;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string;
}

export interface ResourceDiagnosticReport {
  resourceId: string;
  slug: string;
  displayName: string;
  organizationId: string;
  syncPolicy: 'local-only' | 'remote-authorized';
  consistencyState: ResourceConsistencyState;
  local: {
    hasSqliteRecord: boolean;
    hasVersionRecord: boolean;
    version: string | null;
    expectedFiles: number;
    presentFiles: number;
    missingFiles: string[];
    corruptedFiles: string[];
    integrityVerified: boolean;
    totalLocalBytes: number;
  };
  remote: {
    checked: boolean;
    hasMetadata: boolean;
    hasArchive: boolean;
    version: string | null;
    revision: number | null;
    archiveSize: number | null;
    archiveSha256: string | null;
    lastConfirmedAt: string | null;
    lastRecoveryVerifiedAt: string | null;
    exceedsSizeLimit: boolean;
  };
  pendingOutboxStatus: OutboxStatus | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  recommendedAction: string | null;
}

export interface StorageOverview {
  local: {
    dbBytes: number;
    objectsBytes: number;
    versionsBytes: number;
    logsBytes: number;
    stagingBytes: number;
    totalBytes: number;
    logRetentionDays: number;
    logBudgetBytes: number;
    versionsCount: number;
    unreferencedVersionsCount: number;
  };
  remote: RemoteStorageOverview | null;
  remoteError: string | null;
  limits: typeof SYNC_LIMITS;
}

export interface SyncOutboxOperation {
  operationId: string;
  entityType: 'organization' | 'resource' | 'resource_version';
  entityId: string;
  action: 'upsert' | 'delete';
  baseRevision: number;
  status?: OutboxStatus;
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
  deviceName: string;
  protocolVersion: number;
  session: SanitizedAuthSession;
  lastSequence: number;
  lastSyncedAt: string | null;
  pendingOutboxCount: number;
  conflictsCount: number;
  state: 'idle' | 'unconfigured' | 'offline' | 'syncing' | 'completed' | 'conflict' | 'error';
  lastError: string | null;
  lastErrorCode: string | null;
}

export const AIVORA_SYNC_PROTOCOL_VERSION = 2;
export const AIVORA_APP_VERSION = '1.1.0';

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
