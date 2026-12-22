import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const PASSWORD_ROUNDS = 12;
const PIN_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, PASSWORD_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, PIN_ROUNDS);
}

export async function verifyPin(pin: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pin, hash);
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
