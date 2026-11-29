export interface CloudEnv {
  DB: D1Database;
  OWNER_EMAIL?: string;
  ALLOWED_ORIGINS?: string;
  IDENTRA_ISSUER: string;
  IDENTRA_JWKS_URL: string;
  IDENTRA_AUDIENCE: string;
}

export interface IdentraClaims {
  iss: string;
  sub: string;
  aud: string | string[];
  iat: number;
  nbf?: number;
  exp: number;
  jti: string;
  sid: string;
  client_id: string;
  scope: string;
}

interface PublicEd25519Jwk {
  kty: string;
  crv: string;
  x: string;
  kid: string;
  alg?: string;
}

const JWKS_CACHE_TTL_MS = 5 * 60 * 1000;
const JWKS_REFRESH_COOLDOWN_MS = 10 * 1000;
const REQUIRED_SCOPE = 'aivora:access';

let jwksCache: { url: string; keys: Map<string, CryptoKey>; fetchedAtMs: number } | null = null;
let lastJwksAttemptMs = 0;

function base64UrlDecode(str: string): Uint8Array<ArrayBuffer> {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const binary = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function fetchJwksKeys(jwksUrl: string): Promise<Map<string, CryptoKey>> {
  lastJwksAttemptMs = Date.now();
  const res = await fetch(jwksUrl, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`JWKS fetch failed (${res.status}).`);
  const body = (await res.json()) as { keys?: PublicEd25519Jwk[] };
  if (!body || !Array.isArray(body.keys)) throw new Error('Invalid JWKS response.');

  const map = new Map<string, CryptoKey>();
  for (const jwk of body.keys) {
    if (jwk.kty === 'OKP' && jwk.crv === 'Ed25519' && jwk.kid && (!jwk.alg || jwk.alg === 'EdDSA')) {
      const key = await crypto.subtle.importKey('jwk', jwk, { name: 'Ed25519' }, false, ['verify']);
      map.set(jwk.kid, key);
    }
  }
  jwksCache = { url: jwksUrl, keys: map, fetchedAtMs: Date.now() };
  return map;
}

async function resolvePublicKey(jwksUrl: string, kid: string): Promise<CryptoKey | null> {
  const now = Date.now();
  if (jwksCache && jwksCache.url === jwksUrl && now - jwksCache.fetchedAtMs < JWKS_CACHE_TTL_MS) {
    const hit = jwksCache.keys.get(kid);
    if (hit) return hit;
    if (now - lastJwksAttemptMs < JWKS_REFRESH_COOLDOWN_MS) return null;
  }
  const fresh = await fetchJwksKeys(jwksUrl);
  return fresh.get(kid) ?? null;
}

/**
 * Verifica localmente un Access Token Ed25519 (`EdDSA`, `typ: at+jwt`) emitido por Identra
 * para la audiencia `aivora-api` con el scope `aivora:access`. Sin secretos compartidos.
 */
export async function verifyIdentraAccessToken(
  token: string,
  config: { issuer: string; jwksUrl: string; audience: string },
): Promise<IdentraClaims | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    if (!headerB64 || !payloadB64 || !sigB64) return null;

    const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(headerB64))) as {
      alg?: string;
      typ?: string;
      kid?: string;
    };
    if (header.alg !== 'EdDSA' || header.typ !== 'at+jwt' || !header.kid) return null;

    const publicKey = await resolvePublicKey(config.jwksUrl, header.kid);
    if (!publicKey) return null;

    const valid = await crypto.subtle.verify(
      'Ed25519',
      publicKey,
      base64UrlDecode(sigB64),
      new TextEncoder().encode(`${headerB64}.${payloadB64}`),
    );
    if (!valid) return null;

    const claims = JSON.parse(
      new TextDecoder().decode(base64UrlDecode(payloadB64)),
    ) as IdentraClaims;
    const nowSec = Math.floor(Date.now() / 1000);
    if (claims.iss !== config.issuer.replace(/\/+$/, '')) return null;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!audiences.includes(config.audience)) return null;
    if (typeof claims.exp !== 'number' || claims.exp <= nowSec - 5) return null;
    if (typeof claims.nbf === 'number' && claims.nbf > nowSec + 5) return null;

    const scopes = (claims.scope ?? '').trim().split(/\s+/).filter(Boolean);
    if (!scopes.includes(REQUIRED_SCOPE)) return null;

    return claims;
  } catch {
    return null;
  }
}
