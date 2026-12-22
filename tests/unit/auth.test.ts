import { describe, expect, it } from 'vitest';
import { hashPassword, hashPin, verifyPassword, verifyPin } from '@/lib/auth/crypto';
import { checkRateLimit, resetRateLimit } from '@/lib/auth/rate-limit';

describe('auth crypto & rate limiting', () => {
  it('hashes and verifies passwords and PINs securely', async () => {
    const passHash = await hashPassword('Owner@1234');
    expect(passHash).not.toBe('Owner@1234');
    expect(await verifyPassword('Owner@1234', passHash)).toBe(true);
    expect(await verifyPassword('WrongPass1', passHash)).toBe(false);

    const pinHash = await hashPin('1111');
    expect(pinHash).not.toBe('1111');
    expect(await verifyPin('1111', pinHash)).toBe(true);
    expect(await verifyPin('2222', pinHash)).toBe(false);
  });

  it('enforces sliding-window rate limits and resets cleanly', () => {
    const key = 'test-login-key';
    resetRateLimit(key);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    resetRateLimit(key);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
  });
});
