import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

function runSync(args, label) {
  console.log(`[aivora] ${label}...`);
  const res = spawnSync(npmCmd, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWin,
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

if (!existsSync(resolve(rootDir, 'packages/contracts/dist/index.js'))) {
  runSync(['run', 'build:contracts'], 'Compilando @aivora/contracts');
}

if (!existsSync(resolve(rootDir, 'apps/local-api/dist/index.js'))) {
  runSync(['run', 'build:local-api'], 'Compilando @aivora/local-api');
}

if (!existsSync(resolve(rootDir, 'apps/web/dist/web/browser/index.html'))) {
  runSync(['run', 'build:web'], 'Compilando interfaz Angular (@aivora/web)');
}

console.log('[aivora] Iniciando runtime local en http://localhost:4316 ...');
const child = spawn(process.execPath, [resolve(rootDir, 'apps/local-api/dist/index.js')], {
  cwd: rootDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    AIVORA_PORT: process.env.AIVORA_PORT || '4316',
    AIVORA_WEB_DIST: resolve(rootDir, 'apps/web/dist/web/browser'),
    AIVORA_REPO_ROOT: rootDir,
  },
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    child.kill(signal);
  });
}

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
