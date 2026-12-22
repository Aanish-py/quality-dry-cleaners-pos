import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const PBKDF2_PREFIX = 'pbkdf2_sha256';
const PBKDF2_PASSWORD_ITERATIONS = 100_000;
const PBKDF2_PIN_ITERATIONS = 50_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

async function derivePbkdf2(
  secret: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<Uint8Array> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await globalThis.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    key,
    HASH_BITS
  );
  return new Uint8Array(bits);
}

async function hashWithPbkdf2(secret: string, iterations: number): Promise<string> {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const derived = await derivePbkdf2(secret, salt, iterations);
  return `${PBKDF2_PREFIX}$${iterations}$${toHex(salt)}$${toHex(derived)}`;
}

async function verifySecret(secret: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  if (storedHash.startsWith(`${PBKDF2_PREFIX}$`)) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return false;
    const iterations = Number(parts[1]);
    const saltRaw = fromHex(parts[2] || '');
    const expected = fromHex(parts[3] || '');
    if (!Number.isInteger(iterations) || iterations <= 0 || !saltRaw || !expected) {
      return false;
    }
    const salt = new Uint8Array(saltRaw.length);
    salt.set(saltRaw);
    const derived = await derivePbkdf2(secret, salt, iterations);
    return timingSafeEqualBytes(derived, expected);
  }
  // Legacy bcrypt hash fallback for existing records in Node environments
  return bcrypt.compare(secret, storedHash);
}

export async function hashPassword(password: string): Promise<string> {
  return hashWithPbkdf2(password, PBKDF2_PASSWORD_ITERATIONS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return verifySecret(password, hash);
}

export async function hashPin(pin: string): Promise<string> {
  return hashWithPbkdf2(pin, PBKDF2_PIN_ITERATIONS);
}

export async function verifyPin(pin: string, hash: string): Promise<boolean> {
  return verifySecret(pin, hash);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET || 'dev-fallback-secret-change-in-prod';
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

export function deriveCsrfToken(sessionToken: string): string {
  const secret = process.env.SESSION_SECRET || 'dev-fallback-secret-change-in-prod';
  return crypto.createHmac('sha256', `${secret}:csrf`).update(sessionToken).digest('hex');
}
