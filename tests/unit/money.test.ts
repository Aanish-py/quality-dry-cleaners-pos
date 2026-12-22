import { describe, expect, it } from 'vitest';
import {
  calculateBillTotals,
  computePaymentStatus,
  formatInr,
  rupeesToPaise
} from '@/lib/money';

describe('money utilities (integer paise)', () => {
  it('converts rupees to integer paise cleanly without float drift', () => {
    expect(rupeesToPaise(90)).toBe(9000);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise(-5)).toBe(0);
  });

  it('formats whole rupees without decimals and fractional rupees with 2 decimals', () => {
    expect(formatInr(85000)).toBe('₹850');
    expect(formatInr(85050)).toBe('₹850.50');
    expect(formatInr(0)).toBe('₹0');
    expect(formatInr(-5000)).toBe('-₹50');
  });

  it('calculates subtotal, express surcharge, clamped discount, and per-bill rounded GST', () => {
    // 2 * 250 + 1 * 100 = ₹600 = 60000 paise
    const result = calculateBillTotals({
      lines: [
        { qty: 2, ratePaise: 25000 },
        { qty: 1, ratePaise: 10000 }
      ],
      express: true,
      expressPct: 50,
      discountPaise: 5000, // ₹50
      gstEnabled: true,
      gstRateBps: 500 // 5%
    });

    expect(result.totalQty).toBe(3);
    expect(result.subtotalPaise).toBe(60000);
    expect(result.expressSurchargePaise).toBe(30000);
    expect(result.discountPaise).toBe(5000);
    expect(result.taxablePaise).toBe(85000);
    expect(result.gstPaise).toBe(4250); // ₹42.50
    expect(result.totalPaise).toBe(89250); // ₹892.50
  });

  it('clamps discount to subtotal + express surcharge and rounds GST half-up per bill', () => {
    const res = calculateBillTotals({
      lines: [{ qty: 1, ratePaise: 9900 }], // ₹99
      express: false,
      expressPct: 50,
      discountPaise: 0,
      gstEnabled: true,
      gstRateBps: 500 // 5% of 9900 = 495 paise
    });
    expect(res.gstPaise).toBe(495);
    expect(res.totalPaise).toBe(10395);

    const overDiscount = calculateBillTotals({
      lines: [{ qty: 1, ratePaise: 1000 }],
      express: false,
      expressPct: 0,
      discountPaise: 99999,
      gstEnabled: true,
      gstRateBps: 1800
    });
    expect(overDiscount.discountPaise).toBe(1000);
    expect(overDiscount.taxablePaise).toBe(0);
    expect(overDiscount.gstPaise).toBe(0);
    expect(overDiscount.totalPaise).toBe(0);
  });

  it('computes payment status for unpaid, partial, and paid orders', () => {
    expect(computePaymentStatus(10000, 0)).toBe('unpaid');
    expect(computePaymentStatus(10000, 4000)).toBe('partial');
    expect(computePaymentStatus(10000, 10000)).toBe('paid');
    expect(computePaymentStatus(10000, 12000)).toBe('paid');
  });
});
