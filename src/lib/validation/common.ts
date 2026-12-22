import { z } from 'zod';

/**
 * Normalizes an Indian mobile phone number to 10 digits if possible.
 * Returns "" if empty, or throws/fails Zod if non-empty and invalid.
 */
export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(phone: string): boolean {
  return /^[6-9]\d{9}$/.test(phone);
}

export const optionalPhoneSchema = z
  .string()
  .trim()
  .max(16)
  .transform((val) => normalizeIndianPhone(val))
  .refine((val) => val === '' || isValidIndianPhone(val), {
    message: 'Enter a valid 10-digit Indian mobile number (starting with 6-9)'
  });

export const requiredPhoneSchema = z
  .string()
  .trim()
  .transform((val) => normalizeIndianPhone(val))
  .refine((val) => isValidIndianPhone(val), {
    message: 'Enter a valid 10-digit Indian mobile number (starting with 6-9)'
  });

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid YYYY-MM-DD date');

export const pinSchema = z.string().regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits');

export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine((val) => val === '' || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(val), {
    message: 'Invalid 15-character GSTIN format'
  });

export const safeText = (maxLen = 200) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ''));

/** Neutralizes spreadsheet formula injection (CSV cells starting with =, +, -, @, tab, CR). */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  const escaped = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(escaped)) {
    return `"${escaped.replace(/"/g, '""')}"`;
  }
  return escaped;
}
