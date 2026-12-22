/**
 * Asia/Kolkata (IST, UTC+05:30) date helpers.
 * All DB timestamps are stored in UTC; business calendar dates (YYYY-MM-DD)
 * are always computed in Asia/Kolkata to avoid off-by-one-day UTC bugs.
 */

export const SHOP_TIMEZONE = 'Asia/Kolkata';

const istDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHOP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

const istNiceDateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: SHOP_TIMEZONE,
  day: 'numeric',
  month: 'short'
});

const istDateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: SHOP_TIMEZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true
});

/** Returns YYYY-MM-DD in Asia/Kolkata for a given UTC Date. */
export function toIstDateIso(date: Date = new Date()): string {
  return istDateFormatter.format(date);
}

/** Returns today's YYYY-MM-DD in Asia/Kolkata. */
export function todayIstIso(now: Date = new Date()): string {
  return toIstDateIso(now);
}

/** Adds calendar days to an IST YYYY-MM-DD date string cleanly without DST/UTC shift. */
export function addDaysToIstIso(baseIso: string, days: number): string {
  const parts = baseIso.split('-').map(Number);
  const year = parts[0] ?? 2026;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const utc = new Date(Date.UTC(year, month - 1, day + Math.trunc(days)));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIst(days: number, now: Date = new Date()): string {
  return addDaysToIstIso(todayIstIso(now), days);
}

/** Formats YYYY-MM-DD as "20 Dec" in Asia/Kolkata. */
export function formatNiceIstDate(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso ?? '';
  const d = new Date(`${iso}T12:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return iso;
  return istNiceDateFormatter.format(d);
}

/** Formats a UTC timestamp in Asia/Kolkata for display (receipts, audit log). */
export function formatIstDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  return istDateTimeFormatter.format(d);
}

/** Computes counter scope key for yearly reset policies in IST. */
export function getCounterScope(
  policy: 'none' | 'yearly_fy' | 'yearly_cal',
  now: Date = new Date()
): string {
  if (policy === 'none') return 'default';
  const iso = toIstDateIso(now);
  const [yStr, mStr] = iso.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (policy === 'yearly_cal') {
    return `CAL${year}`;
  }
  // Indian Fiscal Year: Apr 1 – Mar 31
  const fyStart = month >= 4 ? year : year - 1;
  return `FY${fyStart}-${String(fyStart + 1).slice(-2)}`;
}
