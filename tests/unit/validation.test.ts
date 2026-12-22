import { describe, expect, it } from 'vitest';
import {
  gstinSchema,
  normalizeIndianPhone,
  optionalPhoneSchema,
  pinSchema,
  sanitizeCsvCell
} from '@/lib/validation/common';

describe('validation & sanitization', () => {
  it('normalizes and validates 10-digit Indian mobile numbers', () => {
    expect(normalizeIndianPhone('+91 98220 11223')).toBe('9822011223');
    expect(normalizeIndianPhone('09822011223')).toBe('9822011223');
    expect(optionalPhoneSchema.parse('')).toBe('');
    expect(optionalPhoneSchema.parse('98220-11223')).toBe('9822011223');
    expect(() => optionalPhoneSchema.parse('1234567890')).toThrow();
    expect(() => optionalPhoneSchema.parse('98220')).toThrow();
  });

  it('validates 4-6 digit staff PINs', () => {
    expect(pinSchema.parse('1111')).toBe('1111');
    expect(pinSchema.parse('123456')).toBe('123456');
    expect(() => pinSchema.parse('123')).toThrow();
    expect(() => pinSchema.parse('12ab')).toThrow();
  });

  it('validates optional Indian GSTIN format', () => {
    expect(gstinSchema.parse('')).toBe('');
    expect(gstinSchema.parse('27aabcu9603r1zm')).toBe('27AABCU9603R1ZM');
    expect(() => gstinSchema.parse('INVALIDGST')).toThrow();
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(sanitizeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(sanitizeCsvCell('+1234')).toBe("'+1234");
    expect(sanitizeCsvCell('Meera, Patil')).toBe('"Meera, Patil"');
    expect(sanitizeCsvCell('Shirt')).toBe('Shirt');
  });
});
