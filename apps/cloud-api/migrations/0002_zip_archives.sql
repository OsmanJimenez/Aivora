-- Aivora Cloud D1 Migration 0002 — Compressed ZIP Archive Storage (Latest Remote Version Only)
-- Non-destructive migration: preserves existing organizations/resources metadata rows so legacy
-- metadata-only resources are explicitly detectable as hasArchive = false (REMOTE_ARCHIVE_MISSING).
-- Cloudflare Worker NEVER decompresses ZIPs and NEVER stores uncompressed files or detailed logs here.

CREATE TABLE IF NOT EXISTS resource_archives (
  resource_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  archive_blob BLOB NOT NULL,
  archive_sha256 TEXT NOT NULL,
  archive_size INTEGER NOT NULL,
  content_hash TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_resource_archives_owner ON resource_archives(owner_id, deleted);
CREATE INDEX IF NOT EXISTS idx_resource_archives_org ON resource_archives(organization_id, deleted);
