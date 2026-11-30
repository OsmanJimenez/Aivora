import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type {
  ObservabilityLogLevel,
  StructuredLogEntry,
  StructuredLogQueryResult,
  SyncTimelineStep,
} from '@aivora/contracts';
import type { LocalRuntimeConfig } from '../config.js';
import type { LocalDatabase } from '../db/database.js';

const LEVEL_WEIGHT: Record<ObservabilityLogLevel, number> = {
  TRACE: 10,
  DEBUG: 20,
  INFO: 30,
  WARN: 40,
  ERROR: 50,
  FATAL: 60,
};

const SENSITIVE_KEY_PATTERN = /(token|authorization|password|secret|cookie|apikey|api_key|bearer|credential|private_key)/i;
const SENSITIVE_VALUE_PATTERN = /(eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|Bearer\s+\S+|-----BEGIN|sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9_]{20,})/i;

export interface LogEmitInput {
  level?: ObservabilityLogLevel;
  component: string;
  event: string;
  category: string;
  operationId?: string | null;
  correlationId?: string | null;
  sessionId?: string | null;
  resourceId?: string | null;
  organizationId?: string | null;
  version?: string | null;
  revision?: number | null;
  stage?: string | null;
  status: string;
  durationMs?: number | null;
  bytesProcessed?: number | null;
  errorCode?: string | null;
  message: string;
  context?: Record<string, unknown>;
  recommendedAction?: string | null;
}

export interface LogQueryFilter {
  level?: string;
  category?: string;
  component?: string;
  status?: string;
  errorCode?: string;
  resourceId?: string;
  organizationId?: string;
  sessionId?: string;
  correlationId?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export function sanitizeLogContext(input?: Record<string, unknown>): Record<string, unknown> {
  if (!input || typeof input !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (typeof val === 'string') {
      out[key] = SENSITIVE_VALUE_PATTERN.test(val) ? '[REDACTED]' : val.slice(0, 600);
    } else if (typeof val === 'number' || typeof val === 'boolean' || val === null) {
      out[key] = val;
    } else if (Array.isArray(val)) {
      out[key] = val.slice(0, 25).map((item) =>
        typeof item === 'string' && SENSITIVE_VALUE_PATTERN.test(item) ? '[REDACTED]' : item
      );
    }
  }
  return out;
}

export function sanitizeMessage(msg: string): string {
  return msg.replace(SENSITIVE_VALUE_PATTERN, '[REDACTED]').slice(0, 1000);
}

export class ObservabilityService {
  private readonly maxFileBytes = 10 * 1024 * 1024; // 10 MB per rotated file
  private writesSincePrune = 0;

  constructor(
    private readonly db: LocalDatabase,
    private readonly config: LocalRuntimeConfig
  ) {
    mkdirSync(this.config.logsDir, { recursive: true });
  }

  getConfig(): { level: ObservabilityLogLevel; retentionDays: number; budgetBytes: number } {
    const level = (this.db.getSetting<ObservabilityLogLevel>('logLevel') ?? 'INFO') as ObservabilityLogLevel;
    const retentionDays = this.db.getSetting<number>('logRetentionDays') ?? 30;
    const budgetBytes = this.db.getSetting<number>('logBudgetBytes') ?? 100 * 1024 * 1024;
    return { level, retentionDays, budgetBytes };
  }

  updateConfig(patch: {
    level?: ObservabilityLogLevel;
    retentionDays?: number;
    budgetBytes?: number;
  }): { level: ObservabilityLogLevel; retentionDays: number; budgetBytes: number } {
    if (patch.level && patch.level in LEVEL_WEIGHT) {
      this.db.setSetting('logLevel', patch.level);
    }
    if (typeof patch.retentionDays === 'number' && patch.retentionDays >= 1 && patch.retentionDays <= 365) {
      this.db.setSetting('logRetentionDays', Math.round(patch.retentionDays));
    }
    if (typeof patch.budgetBytes === 'number' && patch.budgetBytes >= 5 * 1024 * 1024) {
      this.db.setSetting('logBudgetBytes', Math.round(patch.budgetBytes));
    }
    return this.getConfig();
  }

  emit(input: LogEmitInput): StructuredLogEntry | null {
    const level: ObservabilityLogLevel = input.level ?? 'INFO';
    const cfg = this.getConfig();
    if (LEVEL_WEIGHT[level] < LEVEL_WEIGHT[cfg.level]) {
      return null;
    }

    const deviceId = this.db.getSetting<string>('deviceId') ?? 'local-device';
    const entry: StructuredLogEntry = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      level,
      component: input.component,
      event: input.event,
      category: input.category,
      operationId: input.operationId ?? null,
      correlationId: input.correlationId ?? null,
      sessionId: input.sessionId ?? null,
      deviceId,
      resourceId: input.resourceId ?? null,
      organizationId: input.organizationId ?? null,
      version: input.version ?? null,
      revision: input.revision ?? null,
      stage: input.stage ?? null,
      status: input.status,
      durationMs: input.durationMs ?? null,
      bytesProcessed: input.bytesProcessed ?? null,
      errorCode: input.errorCode ?? null,
      message: sanitizeMessage(input.message),
      context: sanitizeLogContext(input.context),
      recommendedAction: input.recommendedAction ?? null,
    };

    try {
      this.db.db
        .prepare(
          `INSERT INTO structured_logs (
            id, timestamp, level, component, event, category,
            operation_id, correlation_id, session_id, device_id,
            resource_id, organization_id, version, revision,
            stage, status, duration_ms, bytes_processed,
            error_code, message, context_json, recommended_action
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          entry.id,
          entry.timestamp,
          entry.level,
          entry.component,
          entry.event,
          entry.category,
          entry.operationId,
          entry.correlationId,
          entry.sessionId,
          entry.deviceId,
          entry.resourceId,
          entry.organizationId,
          entry.version,
          entry.revision,
          entry.stage,
          entry.status,
          entry.durationMs,
          entry.bytesProcessed,
          entry.errorCode,
          entry.message,
          JSON.stringify(entry.context),
          entry.recommendedAction
        );
    } catch {
      // Never break business flow if logging fails
    }

    this.appendToJsonl(entry);

    this.writesSincePrune++;
    if (this.writesSincePrune >= 200) {
      this.writesSincePrune = 0;
      this.enforceRetention();
    }

    return entry;
  }

  private appendToJsonl(entry: StructuredLogEntry): void {
    try {
      const logFile = join(this.config.logsDir, 'aivora-events.jsonl');
      if (existsSync(logFile) && statSync(logFile).size >= this.maxFileBytes) {
        const rotated = join(this.config.logsDir, `aivora-events-${Date.now()}.jsonl`);
        renameSync(logFile, rotated);
      }
      appendFileSync(logFile, JSON.stringify(entry) + '\n', 'utf8');
    } catch {
      // ignore filesystem logging errors
    }
  }

  enforceRetention(): { deletedRows: number; deletedFiles: number } {
    const cfg = this.getConfig();
    const cutoff = new Date(Date.now() - cfg.retentionDays * 24 * 60 * 60 * 1000).toISOString();

    // Protect logs belonging to active/running sessions
    const activeSessions = (
      this.db.db
        .prepare("SELECT id FROM sync_sessions WHERE status IN ('pending', 'running')")
        .all() as { id: string }[]
    ).map((r) => r.id);

    let deletedRows = 0;
    if (activeSessions.length === 0) {
      const res = this.db.db.prepare('DELETE FROM structured_logs WHERE timestamp < ?').run(cutoff);
      deletedRows = Number(res.changes ?? 0);
    } else {
      const placeholders = activeSessions.map(() => '?').join(',');
      const res = this.db.db
        .prepare(
          `DELETE FROM structured_logs WHERE timestamp < ? AND (session_id IS NULL OR session_id NOT IN (${placeholders}))`
        )
        .run(cutoff, ...activeSessions);
      deletedRows = Number(res.changes ?? 0);
    }

    // Enforce file budget in logsDir
    let deletedFiles = 0;
    try {
      const files = readdirSync(this.config.logsDir)
        .filter((f) => f.endsWith('.jsonl'))
        .map((name) => {
          const full = join(this.config.logsDir, name);
          const st = statSync(full);
          return { name, full, size: st.size, mtimeMs: st.mtimeMs };
        })
        .sort((a, b) => a.mtimeMs - b.mtimeMs);

      let totalSize = files.reduce((s, f) => s + f.size, 0);
      for (const f of files) {
        if (totalSize <= cfg.budgetBytes) break;
        if (f.name === 'aivora-events.jsonl') continue;
        unlinkSync(f.full);
        totalSize -= f.size;
        deletedFiles++;
      }
    } catch {
      // ignore
    }

    return { deletedRows, deletedFiles };
  }

  query(filter: LogQueryFilter = {}): StructuredLogQueryResult {
    const page = Math.max(1, Number(filter.page || 1));
    const pageSize = Math.min(200, Math.max(1, Number(filter.pageSize || 50)));
    const offset = (page - 1) * pageSize;

    const where: string[] = [];
    const params: (string | number)[] = [];

    if (filter.level) {
      where.push('level = ?');
      params.push(filter.level.toUpperCase());
    }
    if (filter.category) {
      where.push('category = ?');
      params.push(filter.category);
    }
    if (filter.component) {
      where.push('component = ?');
      params.push(filter.component);
    }
    if (filter.status) {
      where.push('status = ?');
      params.push(filter.status);
    }
    if (filter.errorCode) {
      where.push('error_code = ?');
      params.push(filter.errorCode);
    }
    if (filter.resourceId) {
      where.push('resource_id = ?');
      params.push(filter.resourceId);
    }
    if (filter.organizationId) {
      where.push('organization_id = ?');
      params.push(filter.organizationId);
    }
    if (filter.sessionId) {
      where.push('session_id = ?');
      params.push(filter.sessionId);
    }
    if (filter.correlationId) {
      where.push('correlation_id = ?');
      params.push(filter.correlationId);
    }
    if (filter.from) {
      where.push('timestamp >= ?');
      params.push(filter.from);
    }
    if (filter.to) {
      where.push('timestamp <= ?');
      params.push(filter.to);
    }
    if (filter.search) {
      where.push('(message LIKE ? OR event LIKE ? OR error_code LIKE ? OR resource_id LIKE ?)');
      const pattern = `%${filter.search}%`;
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const total = (
      this.db.db.prepare(`SELECT COUNT(*) as c FROM structured_logs ${whereSql}`).get(...params) as {
        c: number;
      }
    ).c;

    const rows = this.db.db
      .prepare(
        `SELECT * FROM structured_logs ${whereSql} ORDER BY timestamp DESC LIMIT ? OFFSET ?`
      )
      .all(...params, pageSize, offset) as Record<string, unknown>[];

    const items = rows.map((r) => this.mapRow(r));
    return {
      items,
      total,
      page,
      pageSize,
      hasMore: offset + items.length < total,
    };
  }

  getSessionTimeline(sessionId: string): SyncTimelineStep[] {
    const rows = this.db.db
      .prepare(
        'SELECT * FROM structured_logs WHERE session_id = ? ORDER BY timestamp ASC LIMIT 500'
      )
      .all(sessionId) as Record<string, unknown>[];

    return rows.map((r) => {
      const rawStatus = String(r['status'] ?? 'ok');
      const status: SyncTimelineStep['status'] =
        rawStatus === 'failed' || rawStatus === 'error'
          ? 'failed'
          : rawStatus === 'partial' || rawStatus === 'warning'
            ? 'partial'
            : rawStatus === 'skipped'
              ? 'skipped'
              : rawStatus === 'retried'
                ? 'retried'
                : rawStatus === 'pending' || rawStatus === 'started'
                  ? 'pending'
                  : 'ok';

      return {
        id: String(r['id']),
        timestamp: String(r['timestamp']),
        stage: String(r['stage'] ?? r['event']),
        event: String(r['event']),
        status,
        resourceId: r['resource_id'] ? String(r['resource_id']) : null,
        durationMs: r['duration_ms'] != null ? Number(r['duration_ms']) : null,
        bytesProcessed: r['bytes_processed'] != null ? Number(r['bytes_processed']) : null,
        errorCode: r['error_code'] ? String(r['error_code']) : null,
        message: String(r['message']),
        recommendedAction: r['recommended_action'] ? String(r['recommended_action']) : null,
        context: JSON.parse(String(r['context_json'] || '{}')),
      };
    });
  }

  clearLogs(): { deletedRows: number } {
    const res = this.db.db
      .prepare(
        "DELETE FROM structured_logs WHERE session_id IS NULL OR session_id NOT IN (SELECT id FROM sync_sessions WHERE status IN ('pending', 'running'))"
      )
      .run();
    return { deletedRows: Number(res.changes ?? 0) };
  }

  getLogsDirBytes(): number {
    if (!existsSync(this.config.logsDir)) return 0;
    let total = 0;
    try {
      for (const f of readdirSync(this.config.logsDir)) {
        const full = join(this.config.logsDir, f);
        if (statSync(full).isFile()) total += statSync(full).size;
      }
    } catch {
      // ignore
    }
    return total;
  }

  private mapRow(r: Record<string, unknown>): StructuredLogEntry {
    return {
      id: String(r['id']),
      timestamp: String(r['timestamp']),
      level: String(r['level']) as ObservabilityLogLevel,
      component: String(r['component']),
      event: String(r['event']),
      category: String(r['category']),
      operationId: r['operation_id'] ? String(r['operation_id']) : null,
      correlationId: r['correlation_id'] ? String(r['correlation_id']) : null,
      sessionId: r['session_id'] ? String(r['session_id']) : null,
      deviceId: String(r['device_id']),
      resourceId: r['resource_id'] ? String(r['resource_id']) : null,
      organizationId: r['organization_id'] ? String(r['organization_id']) : null,
      version: r['version'] ? String(r['version']) : null,
      revision: r['revision'] != null ? Number(r['revision']) : null,
      stage: r['stage'] ? String(r['stage']) : null,
      status: String(r['status']),
      durationMs: r['duration_ms'] != null ? Number(r['duration_ms']) : null,
      bytesProcessed: r['bytes_processed'] != null ? Number(r['bytes_processed']) : null,
      errorCode: r['error_code'] ? String(r['error_code']) : null,
      message: String(r['message']),
      context: JSON.parse(String(r['context_json'] || '{}')),
      recommendedAction: r['recommended_action'] ? String(r['recommended_action']) : null,
    };
  }
}
