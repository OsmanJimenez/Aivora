import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

if (!existsSync(resolve(rootDir, 'packages/contracts/dist/index.js'))) {
  const res = spawnSync(npmCmd, ['run', 'build:contracts'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWin,
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

// Initial compile of local-api so dist/index.js exists before watching
const buildApi = spawnSync(npmCmd, ['--workspace=@aivora/local-api', 'run', 'build'], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: isWin,
});
if (buildApi.status !== 0) process.exit(buildApi.status ?? 1);

// Watch-compile TypeScript -> dist/*.js
const tscWatch = spawn(
  npmCmd,
  ['--workspace=@aivora/local-api', 'exec', '--', 'tsc', '--watch', '--preserveWatchOutput', '-p', 'tsconfig.json'],
  {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWin,
  }
);

// Run compiled local-api with Node --watch on port 4317 (proxied by Angular dev server on :4316)
const api = spawn(process.execPath, ['--watch', resolve(rootDir, 'apps/local-api/dist/index.js')], {
  cwd: rootDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    AIVORA_PORT: '4317',
    AIVORA_REPO_ROOT: rootDir,
  },
});

// Angular dev server on http://localhost:4316
const web = spawn(npmCmd, ['--workspace=@aivora/web', 'run', 'start'], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: isWin,
});

const shutdown = () => {
  tscWatch.kill('SIGINT');
  api.kill('SIGINT');
  web.kill('SIGINT');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
