import { pbkdf2Sync, randomBytes } from 'node:crypto';

const password = process.argv[2];
if (!password) {
  console.error('Uso: node scripts/hash-password.mjs "<tu-contraseña>"');
  process.exit(1);
}

const iterations = 100000;
const salt = randomBytes(16);
const derived = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
const hash = `pbkdf2$${iterations}$${salt.toString('hex')}$${derived.toString('hex')}`;
const jwtSecret = randomBytes(32).toString('base64url');

console.log('\nOWNER_PASSWORD_HASH (copia y pega en wrangler secret put OWNER_PASSWORD_HASH):');
console.log(hash);
console.log('\nAUTH_JWT_SECRET sugerido (copia y pega en wrangler secret put AUTH_JWT_SECRET):');
console.log(jwtSecret);
