import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import type { MiddlewareHandler } from 'hono';

const WINDOWS_RESERVED_NAMES = new Set([
  'con', 'prn', 'aux', 'nul',
  'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9',
]);

const SECRET_PATTERNS: { name: string; regex: RegExp }[] = [
  { name: 'Private Key', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub Token', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{30,}\b/ },
  { name: 'OpenAI/Anthropic Key', regex: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{24,}\b/ },
  { name: 'Hardcoded Secret Assignment', regex: /(?:api[_-]?key|secret[_-]?key|password|bearer_token)\s*[:=]\s*["'][A-Za-z0-9_\-./+]{16,}["']/i },
];

export function sha256Buffer(buf: Buffer | Uint8Array | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

export function normalizeArchivePath(rawPath: string): { valid: boolean; normalized: string; reason?: string } {
  if (!rawPath || rawPath.includes('\0')) {
    return { valid: false, normalized: '', reason: 'Ruta vacía o contiene carácter nulo' };
  }
  const slashPath = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (rawPath.startsWith('/') || rawPath.startsWith('\\') || /^[A-Za-z]:/.test(rawPath)) {
    return { valid: false, normalized: '', reason: `Ruta absoluta no permitida: ${rawPath}` };
  }
  const parts = slashPath.split('/').filter((p) => p.length > 0);
  if (parts.length === 0) {
    return { valid: false, normalized: '', reason: 'Ruta sin segmentos válidos' };
  }
  for (const seg of parts) {
    if (seg === '.' || seg === '..') {
      return { valid: false, normalized: '', reason: `Path traversal detectado: ${rawPath}` };
    }
    const baseName = seg.split('.')[0].toLowerCase();
    if (WINDOWS_RESERVED_NAMES.has(baseName)) {
      return { valid: false, normalized: '', reason: `Nombre reservado de Windows no permitido: ${seg}` };
    }
    if (/[<>:"|?*]/.test(seg)) {
      return { valid: false, normalized: '', reason: `Caracteres inválidos en ruta: ${seg}` };
    }
  }
  return { valid: true, normalized: parts.join('/') };
}

export function isPathInside(parentDir: string, childPath: string): boolean {
  const resolvedParent = resolve(parentDir);
  const resolvedChild = resolve(childPath);
  if (resolvedParent === resolvedChild) return true;
  return resolvedChild.startsWith(resolvedParent.endsWith(sep) ? resolvedParent : resolvedParent + sep);
}

export function scanForSecrets(content: string, relativePath: string): string[] {
  const warnings: string[] = [];
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(content)) {
      warnings.push(`Posible secreto (${pattern.name}) detectado en ${relativePath}`);
    }
  }
  return warnings;
}

export function isProbablyBinary(buf: Buffer): boolean {
  const len = Math.min(buf.length, 4096);
  for (let i = 0; i < len; i++) {
    if (buf[i] === 0) return true;
  }
  return false;
}

export function loopbackSecurityMiddleware(port: number): MiddlewareHandler {
  const allowedHosts = new Set([
    `localhost:${port}`,
    `127.0.0.1:${port}`,
    'localhost:4316',
    '127.0.0.1:4316',
    'localhost',
    '127.0.0.1',
  ]);
  const allowedOrigins = new Set([
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
    'http://localhost:4316',
    'http://127.0.0.1:4316',
    'http://localhost:4200',
    'http://127.0.0.1:4200',
  ]);

  return async (c, next) => {
    const host = c.req.header('host')?.toLowerCase() ?? '';
    if (host && !allowedHosts.has(host)) {
      return c.json(
        { error: { code: 'FORBIDDEN_HOST', message: 'Host no autorizado (protección DNS rebinding).' } },
        403
      );
    }

    const origin = c.req.header('origin');
    if (origin) {
      if (!allowedOrigins.has(origin)) {
        return c.json(
          { error: { code: 'FORBIDDEN_ORIGIN', message: 'Origen no autorizado para la API local.' } },
          403
        );
      }
      c.header('Access-Control-Allow-Origin', origin);
      c.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Aivora-Client');
      c.header('Vary', 'Origin');
    }

    if (c.req.method === 'OPTIONS') {
      return c.body(null, 204);
    }

    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'no-referrer');

    await next();
  };
}
