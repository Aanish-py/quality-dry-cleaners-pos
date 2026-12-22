import { describe, expect, it } from 'vitest';
import { addDaysToIstIso, getCounterScope, toIstDateIso } from '@/lib/dates';

describe('Asia/Kolkata date utilities', () => {
  it('converts late-night UTC timestamps to the next IST calendar day', () => {
    // 2026-12-20T20:00:00Z is 2026-12-21T01:30:00+05:30 in IST
    const utcDate = new Date('2026-12-20T20:00:00.000Z');
    expect(toIstDateIso(utcDate)).toBe('2026-12-21');
  });

  it('adds calendar days accurately across month and leap-year boundaries', () => {
    expect(addDaysToIstIso('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDaysToIstIso('2024-02-28', 2)).toBe('2024-03-01');
    expect(addDaysToIstIso('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('computes fiscal year and calendar year counter scopes in IST', () => {
    // 2026-03-31 18:29Z = 2026-03-31 23:59 IST -> still FY2025-26
    expect(getCounterScope('yearly_fy', new Date('2026-03-31T18:29:00.000Z'))).toBe('FY2025-26');
    // 2026-03-31 18:31Z = 2026-04-01 00:01 IST -> new FY2026-27
    expect(getCounterScope('yearly_fy', new Date('2026-03-31T18:31:00.000Z'))).toBe('FY2026-27');
    expect(getCounterScope('yearly_cal', new Date('2026-12-31T18:31:00.000Z'))).toBe('CAL2027');
    expect(getCounterScope('none', new Date())).toBe('default');
  });
});
