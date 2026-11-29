import { spawn } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const api = spawn(npmCmd, ['--workspace=@aivora/local-api', 'run', 'dev'], {
  cwd: rootDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    AIVORA_PORT: '4316',
    AIVORA_REPO_ROOT: rootDir,
  },
});

const web = spawn(npmCmd, ['--workspace=@aivora/web', 'run', 'start'], {
  cwd: rootDir,
  stdio: 'inherit',
});

const shutdown = () => {
  api.kill('SIGINT');
  web.kill('SIGINT');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
