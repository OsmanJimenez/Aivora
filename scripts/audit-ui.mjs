import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const WEB_SRC = join(process.cwd(), 'apps', 'web', 'src', 'app');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.ts') || entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const files = walk(WEB_SRC);
const violations = [];

for (const file of files) {
  const rel = relative(process.cwd(), file).replace(/\\/g, '/');
  const text = readFileSync(file, 'utf8');

  // 1. Disallow raw unstyled native file inputs (use <atr-file-upload> from @osmanjimenez/atralume/file-upload)
  if (/<input[^>]*type=["']file["'][^>]*>/i.test(text)) {
    violations.push({
      file: rel,
      rule: 'no-raw-file-input',
      message: 'Usa <atr-file-upload> de @osmanjimenez/atralume/file-upload en lugar de <input type="file"> nativo.',
    });
  }

  // 2. Disallow raw technical installation status enums rendered directly without labels.ts
  if (/\{\{\s*inst\.status\s*\}\}/.test(text)) {
    violations.push({
      file: rel,
      rule: 'no-raw-status-enum',
      message: 'Traduce inst.status mediante getInstallationStatusPresentation() de core/presentation/labels.ts.',
    });
  }

  // 3. Disallow raw org.syncPolicy rendered directly
  if (/\{\{\s*org\.syncPolicy\s*\}\}/.test(text)) {
    violations.push({
      file: rel,
      rule: 'no-raw-sync-policy-enum',
      message: 'Traduce org.syncPolicy mediante getSyncPolicyPresentation() de core/presentation/labels.ts.',
    });
  }

  // 4. Disallow atrIconButton without aria-label
  const iconBtnMatches = text.match(/<(?:button|a)[^>]*\batrIconButton\b[^>]*>/g) ?? [];
  for (const tag of iconBtnMatches) {
    if (!/aria-label|\[attr\.aria-label\]/.test(tag)) {
      violations.push({
        file: rel,
        rule: 'icon-button-aria-label',
        message: 'Todo control atrIconButton debe incluir aria-label o [attr.aria-label].',
      });
    }
  }
}

if (violations.length > 0) {
  console.error(`\n[Aivora UI Quality Gate] Se encontraron ${violations.length} incumplimiento(s):\n`);
  for (const v of violations) {
    console.error(`  - [${v.rule}] ${v.file}: ${v.message}`);
  }
  process.exit(1);
}

console.log(`[Aivora UI Quality Gate] OK — ${files.length} archivo(s) verificados, 0 incumplimientos.`);
