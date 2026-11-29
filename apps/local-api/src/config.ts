import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export interface LocalRuntimeConfig {
  port: number;
  host: string;
  dataDir: string;
  dbPath: string;
  objectsDir: string;
  versionsDir: string;
  workspacesDir: string;
  stagingDir: string;
  backupsDir: string;
  logsDir: string;
  webDistDir: string | null;
  repoRoot: string;
  maxZipBytes: number;
  maxExtractedBytes: number;
  maxZipFiles: number;
}

export function resolveDefaultDataDir(): string {
  if (process.env.AIVORA_DATA_DIR && process.env.AIVORA_DATA_DIR.trim()) {
    return resolve(process.env.AIVORA_DATA_DIR.trim());
  }
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
    return join(localAppData, 'AivoraData');
  }
  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', 'AivoraData');
  }
  return join(homedir(), '.local', 'share', 'AivoraData');
}

export function loadConfig(): LocalRuntimeConfig {
  const dataDir = resolveDefaultDataDir();
  const port = Number(process.env.AIVORA_PORT || 4316);
  const repoRoot = process.env.AIVORA_REPO_ROOT
    ? resolve(process.env.AIVORA_REPO_ROOT)
    : resolve(process.cwd());

  const cfg: LocalRuntimeConfig = {
    port: Number.isFinite(port) && port > 0 ? port : 4316,
    host: '127.0.0.1',
    dataDir,
    dbPath: join(dataDir, 'database', 'aivora.sqlite'),
    objectsDir: join(dataDir, 'objects'),
    versionsDir: join(dataDir, 'versions'),
    workspacesDir: join(dataDir, 'workspaces'),
    stagingDir: join(dataDir, 'staging'),
    backupsDir: join(dataDir, 'backups'),
    logsDir: join(dataDir, 'logs'),
    webDistDir: process.env.AIVORA_WEB_DIST ? resolve(process.env.AIVORA_WEB_DIST) : null,
    repoRoot,
    maxZipBytes: 15 * 1024 * 1024, // 15 MB compressed
    maxExtractedBytes: 30 * 1024 * 1024, // 30 MB extracted
    maxZipFiles: 500,
  };

  for (const dir of [
    join(dataDir, 'database'),
    cfg.objectsDir,
    cfg.versionsDir,
    cfg.workspacesDir,
    cfg.stagingDir,
    cfg.backupsDir,
    cfg.logsDir,
  ]) {
    mkdirSync(dir, { recursive: true });
  }

  return cfg;
}
