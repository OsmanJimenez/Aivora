import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';

export class LocalDatabase {
  public readonly db: DatabaseSync;

  constructor(dbPath: string) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL
      );
    `);

    const applied = new Set<number>(
      (this.db.prepare('SELECT version FROM schema_migrations').all() as { version: number }[]).map(
        (r) => r.version
      )
    );

    if (!applied.has(1)) {
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS organizations (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          kind TEXT NOT NULL DEFAULT 'personal',
          sync_policy TEXT NOT NULL DEFAULT 'local-only',
          revision INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS resources (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          namespace TEXT NOT NULL DEFAULT 'local',
          slug TEXT NOT NULL,
          display_name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          latest_version TEXT NOT NULL DEFAULT '1.0.0',
          tags_json TEXT NOT NULL DEFAULT '[]',
          provenance TEXT NOT NULL DEFAULT 'local-import',
          license TEXT NOT NULL DEFAULT 'UNSPECIFIED',
          compatibility TEXT NOT NULL DEFAULT '',
          classification TEXT NOT NULL DEFAULT 'private',
          sync_policy TEXT NOT NULL DEFAULT 'local-only',
          status TEXT NOT NULL DEFAULT 'active',
          metadata_json TEXT NOT NULL DEFAULT '{}',
          embedded_counts_json TEXT NOT NULL DEFAULT '{}',
          remote_available INTEGER NOT NULL DEFAULT 0,
          update_available INTEGER NOT NULL DEFAULT 0,
          revision INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE(organization_id, type, slug)
        );

        CREATE INDEX IF NOT EXISTS idx_resources_org_type ON resources(organization_id, type);
        CREATE INDEX IF NOT EXISTS idx_resources_slug ON resources(slug);

        CREATE TABLE IF NOT EXISTS resource_versions (
          id TEXT PRIMARY KEY,
          resource_id TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
          version TEXT NOT NULL,
          base_version TEXT,
          author TEXT NOT NULL DEFAULT 'local',
          provenance TEXT NOT NULL DEFAULT 'local-import',
          changelog TEXT NOT NULL DEFAULT '',
          manifest_hash TEXT NOT NULL,
          file_count INTEGER NOT NULL DEFAULT 0,
          total_bytes INTEGER NOT NULL DEFAULT 0,
          classification TEXT NOT NULL DEFAULT 'private',
          sync_policy TEXT NOT NULL DEFAULT 'local-only',
          status TEXT NOT NULL DEFAULT 'published',
          published_remotely INTEGER NOT NULL DEFAULT 0,
          metadata_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          UNIQUE(resource_id, version)
        );

        CREATE TABLE IF NOT EXISTS resource_version_files (
          id TEXT PRIMARY KEY,
          version_id TEXT NOT NULL REFERENCES resource_versions(id) ON DELETE CASCADE,
          relative_path TEXT NOT NULL,
          sha256 TEXT NOT NULL,
          size_bytes INTEGER NOT NULL,
          mime_type TEXT NOT NULL,
          is_binary INTEGER NOT NULL DEFAULT 0,
          embedded_type TEXT,
          UNIQUE(version_id, relative_path)
        );

        CREATE INDEX IF NOT EXISTS idx_rvf_version ON resource_version_files(version_id);

        CREATE TABLE IF NOT EXISTS resource_relations (
          id TEXT PRIMARY KEY,
          source_resource_id TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
          source_version TEXT NOT NULL,
          target_resource_id TEXT REFERENCES resources(id) ON DELETE SET NULL,
          target_slug TEXT NOT NULL,
          target_type TEXT NOT NULL,
          version_range TEXT NOT NULL DEFAULT '*',
          relationship TEXT NOT NULL,
          embedded_path TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_rel_source ON resource_relations(source_resource_id);
        CREATE INDEX IF NOT EXISTS idx_rel_target ON resource_relations(target_resource_id);

        CREATE TABLE IF NOT EXISTS projects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          root_path TEXT NOT NULL UNIQUE,
          organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          is_git_repo INTEGER NOT NULL DEFAULT 0,
          git_branch TEXT,
          technologies_json TEXT NOT NULL DEFAULT '[]',
          architecture TEXT NOT NULL DEFAULT 'unknown',
          compatible_agents_json TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS installations (
          id TEXT PRIMARY KEY,
          resource_id TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
          version TEXT NOT NULL,
          organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
          agent_id TEXT NOT NULL,
          scope TEXT NOT NULL,
          target_path TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'installed',
          update_policy TEXT NOT NULL DEFAULT 'manual',
          git_excluded INTEGER NOT NULL DEFAULT 0,
          approved_permissions_json TEXT NOT NULL DEFAULT '[]',
          verified_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_inst_resource ON installations(resource_id);
        CREATE INDEX IF NOT EXISTS idx_inst_project ON installations(project_id);

        CREATE TABLE IF NOT EXISTS installation_files (
          id TEXT PRIMARY KEY,
          installation_id TEXT NOT NULL REFERENCES installations(id) ON DELETE CASCADE,
          relative_path TEXT NOT NULL,
          physical_path TEXT NOT NULL,
          sha256 TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS working_copies (
          id TEXT PRIMARY KEY,
          resource_id TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
          base_version TEXT NOT NULL,
          local_path TEXT NOT NULL UNIQUE,
          status TEXT NOT NULL DEFAULT 'clean',
          changed_files_count INTEGER NOT NULL DEFAULT 0,
          last_scanned_at TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS mcp_servers (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          resource_id TEXT REFERENCES resources(id) ON DELETE SET NULL,
          transport TEXT NOT NULL DEFAULT 'stdio',
          command TEXT,
          args_json TEXT NOT NULL DEFAULT '[]',
          url TEXT,
          env_keys_json TEXT NOT NULL DEFAULT '[]',
          authorized INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'defined',
          target_agents_json TEXT NOT NULL DEFAULT '[]',
          project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
          last_error TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS composition_templates (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          specification_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS composition_history (
          id TEXT PRIMARY KEY,
          organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          agent_id TEXT NOT NULL,
          mode TEXT NOT NULL,
          specification_json TEXT NOT NULL,
          compiled_prompt TEXT NOT NULL,
          estimated_tokens INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'generated',
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sync_outbox (
          operation_id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          action TEXT NOT NULL,
          base_revision INTEGER NOT NULL DEFAULT 0,
          payload_json TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sync_conflicts (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          local_payload_json TEXT NOT NULL,
          server_payload_json TEXT NOT NULL,
          reason TEXT NOT NULL,
          resolved INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS operation_logs (
          id TEXT PRIMARY KEY,
          operation TEXT NOT NULL,
          status TEXT NOT NULL,
          resource_id TEXT,
          summary TEXT NOT NULL,
          details_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sync_sessions (
          id TEXT PRIMARY KEY,
          direction TEXT NOT NULL,
          status TEXT NOT NULL,
          uploaded_json TEXT NOT NULL DEFAULT '[]',
          downloaded_json TEXT NOT NULL DEFAULT '[]',
          conflicts_count INTEGER NOT NULL DEFAULT 0,
          error_message TEXT,
          finished_at TEXT NOT NULL
        );
      `);

      this.db
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')
        .run(1, new Date().toISOString());
    }

    // Migration v2: non-destructive namespace & manifest_hash scalability indexes + provenance column
    if (!applied.has(2)) {
      const cols = (
        this.db.prepare("PRAGMA table_info('resources')").all() as { name: string }[]
      ).map((c) => c.name);
      if (!cols.includes('derived_from_json')) {
        this.db.exec('ALTER TABLE resources ADD COLUMN derived_from_json TEXT;');
      }
      this.db.exec(`
        CREATE INDEX IF NOT EXISTS idx_resources_namespace ON resources(organization_id, namespace, type, slug);
        CREATE INDEX IF NOT EXISTS idx_rv_manifest_hash ON resource_versions(manifest_hash);
        CREATE INDEX IF NOT EXISTS idx_rvf_sha256 ON resource_version_files(sha256);
      `);
      this.db
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')
        .run(2, new Date().toISOString());
    }

    // Migration v3: relax UNIQUE(organization_id, type, slug) -> UNIQUE(organization_id, namespace, type, slug) non-destructively
    if (!applied.has(3)) {
      this.db.exec('PRAGMA foreign_keys = OFF;');
      try {
        this.db.exec(`
          BEGIN;
          CREATE TABLE resources_v3 (
            id TEXT PRIMARY KEY,
            type TEXT NOT NULL,
            namespace TEXT NOT NULL DEFAULT 'local',
            slug TEXT NOT NULL,
            display_name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
            latest_version TEXT NOT NULL DEFAULT '1.0.0',
            tags_json TEXT NOT NULL DEFAULT '[]',
            provenance TEXT NOT NULL DEFAULT 'local-import',
            license TEXT NOT NULL DEFAULT 'UNSPECIFIED',
            compatibility TEXT NOT NULL DEFAULT '',
            classification TEXT NOT NULL DEFAULT 'private',
            sync_policy TEXT NOT NULL DEFAULT 'local-only',
            status TEXT NOT NULL DEFAULT 'active',
            metadata_json TEXT NOT NULL DEFAULT '{}',
            embedded_counts_json TEXT NOT NULL DEFAULT '{}',
            remote_available INTEGER NOT NULL DEFAULT 0,
            update_available INTEGER NOT NULL DEFAULT 0,
            revision INTEGER NOT NULL DEFAULT 1,
            derived_from_json TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            UNIQUE(organization_id, namespace, type, slug)
          );
          INSERT INTO resources_v3 (
            id, type, namespace, slug, display_name, description, organization_id,
            latest_version, tags_json, provenance, license, compatibility,
            classification, sync_policy, status, metadata_json, embedded_counts_json,
            remote_available, update_available, revision, derived_from_json, created_at, updated_at
          )
          SELECT
            id, type, namespace, slug, display_name, description, organization_id,
            latest_version, tags_json, provenance, license, compatibility,
            classification, sync_policy, status, metadata_json, embedded_counts_json,
            remote_available, update_available, revision, derived_from_json, created_at, updated_at
          FROM resources;
          DROP TABLE resources;
          ALTER TABLE resources_v3 RENAME TO resources;
          CREATE INDEX IF NOT EXISTS idx_resources_org_type ON resources(organization_id, type);
          CREATE INDEX IF NOT EXISTS idx_resources_slug ON resources(slug);
          CREATE INDEX IF NOT EXISTS idx_resources_namespace ON resources(organization_id, namespace, type, slug);
          COMMIT;
        `);
      } catch (err) {
        this.db.exec('ROLLBACK;');
        throw err;
      } finally {
        this.db.exec('PRAGMA foreign_keys = ON;');
      }
      this.db
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')
        .run(3, new Date().toISOString());
    }

    // Ensure sync_sessions table exists on already-migrated databases
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sync_sessions (
        id TEXT PRIMARY KEY,
        direction TEXT NOT NULL,
        status TEXT NOT NULL,
        uploaded_json TEXT NOT NULL DEFAULT '[]',
        downloaded_json TEXT NOT NULL DEFAULT '[]',
        conflicts_count INTEGER NOT NULL DEFAULT 0,
        error_message TEXT,
        finished_at TEXT NOT NULL
      );
    `);

    // Migration v4: structured observability logs, outbox status tracking, enhanced sync_sessions, and remote_archive_state
    if (!applied.has(4)) {
      const outboxCols = (
        this.db.prepare("PRAGMA table_info('sync_outbox')").all() as { name: string }[]
      ).map((c) => c.name);
      if (!outboxCols.includes('status')) {
        this.db.exec("ALTER TABLE sync_outbox ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';");
      }
      if (!outboxCols.includes('last_error_code')) {
        this.db.exec('ALTER TABLE sync_outbox ADD COLUMN last_error_code TEXT;');
      }
      if (!outboxCols.includes('last_error')) {
        this.db.exec('ALTER TABLE sync_outbox ADD COLUMN last_error TEXT;');
      }
      if (!outboxCols.includes('retry_count')) {
        this.db.exec('ALTER TABLE sync_outbox ADD COLUMN retry_count INTEGER NOT NULL DEFAULT 0;');
      }
      if (!outboxCols.includes('updated_at')) {
        this.db.exec('ALTER TABLE sync_outbox ADD COLUMN updated_at TEXT;');
      }

      const sessionCols = (
        this.db.prepare("PRAGMA table_info('sync_sessions')").all() as { name: string }[]
      ).map((c) => c.name);
      if (!sessionCols.includes('correlation_id')) {
        this.db.exec('ALTER TABLE sync_sessions ADD COLUMN correlation_id TEXT;');
      }
      if (!sessionCols.includes('summary_text')) {
        this.db.exec('ALTER TABLE sync_sessions ADD COLUMN summary_text TEXT;');
      }
      if (!sessionCols.includes('counters_json')) {
        this.db.exec('ALTER TABLE sync_sessions ADD COLUMN counters_json TEXT;');
      }
      if (!sessionCols.includes('error_code')) {
        this.db.exec('ALTER TABLE sync_sessions ADD COLUMN error_code TEXT;');
      }
      if (!sessionCols.includes('started_at')) {
        this.db.exec('ALTER TABLE sync_sessions ADD COLUMN started_at TEXT;');
      }

      this.db.exec(`
        CREATE TABLE IF NOT EXISTS remote_archive_state (
          resource_id TEXT PRIMARY KEY,
          remote_version TEXT,
          remote_revision INTEGER,
          archive_sha256 TEXT,
          archive_size INTEGER NOT NULL DEFAULT 0,
          has_archive INTEGER NOT NULL DEFAULT 0,
          last_confirmed_at TEXT,
          last_recovery_verified_at TEXT,
          last_checked_at TEXT NOT NULL,
          last_error_code TEXT,
          last_error TEXT
        );

        CREATE TABLE IF NOT EXISTS structured_logs (
          id TEXT PRIMARY KEY,
          timestamp TEXT NOT NULL,
          level TEXT NOT NULL,
          component TEXT NOT NULL,
          event TEXT NOT NULL,
          category TEXT NOT NULL,
          operation_id TEXT,
          correlation_id TEXT,
          session_id TEXT,
          device_id TEXT NOT NULL,
          resource_id TEXT,
          organization_id TEXT,
          version TEXT,
          revision INTEGER,
          stage TEXT,
          status TEXT NOT NULL,
          duration_ms INTEGER,
          bytes_processed INTEGER,
          error_code TEXT,
          message TEXT NOT NULL,
          context_json TEXT NOT NULL DEFAULT '{}',
          recommended_action TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_slogs_ts ON structured_logs(timestamp DESC);
        CREATE INDEX IF NOT EXISTS idx_slogs_session ON structured_logs(session_id, timestamp ASC);
        CREATE INDEX IF NOT EXISTS idx_slogs_corr ON structured_logs(correlation_id);
        CREATE INDEX IF NOT EXISTS idx_slogs_res ON structured_logs(resource_id, timestamp DESC);
        CREATE INDEX IF NOT EXISTS idx_slogs_level ON structured_logs(level);
        CREATE INDEX IF NOT EXISTS idx_slogs_err ON structured_logs(error_code);
      `);

      this.db
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')
        .run(4, new Date().toISOString());
    }

    // Ensure a deviceId exists in app_settings
    const existingDevice = this.getSetting<string>('deviceId');
    if (!existingDevice) {
      this.setSetting('deviceId', `dev-${randomUUID()}`);
    }
  }

  getSetting<T>(key: string): T | null {
    const row = this.db
      .prepare('SELECT value_json FROM app_settings WHERE key = ?')
      .get(key) as { value_json: string } | undefined;
    if (!row) return null;
    try {
      return JSON.parse(row.value_json) as T;
    } catch {
      return null;
    }
  }

  setSetting(key: string, value: unknown): void {
    this.db
      .prepare(
        `INSERT INTO app_settings (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      )
      .run(key, JSON.stringify(value), new Date().toISOString());
  }

  logOperation(
    operation: string,
    status: 'started' | 'completed' | 'failed' | 'warning',
    summary: string,
    resourceId: string | null = null,
    details: Record<string, unknown> = {}
  ): void {
    this.db
      .prepare(
        `INSERT INTO operation_logs (id, operation, status, resource_id, summary, details_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        randomUUID(),
        operation,
        status,
        resourceId,
        summary,
        JSON.stringify(details),
        new Date().toISOString()
      );
  }
}
