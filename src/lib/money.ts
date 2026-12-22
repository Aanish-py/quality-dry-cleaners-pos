/**
 * Integer-paise money calculations and formatting.
 * All currency math uses integer paise (100 paise = ₹1).
 *
 * GST rounding rule:
 * GST is computed per bill on taxablePaise (subtotal + expressSurcharge - discount)
 * using Math.round(taxablePaise * gstRateBps / 10000), rounding half-up to nearest paise.
 */

export interface BillLineInput {
  qty: number;
  ratePaise: number;
}

export interface BillTotalsInput {
  lines: BillLineInput[];
  express: boolean;
  expressPct: number;
  discountPaise: number;
  gstEnabled: boolean;
  gstRateBps: number; // e.g. 500 = 5%
}

export interface BillTotalsResult {
  totalQty: number;
  subtotalPaise: number;
  expressSurchargePaise: number;
  discountPaise: number;
  taxablePaise: number;
  gstPaise: number;
  totalPaise: number;
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.max(0, Math.round(rupees * 100));
}

export function paiseToRupeesNumber(paise: number): number {
  return Math.round(paise) / 100;
}

/**
 * Formats paise as ₹X when whole rupee (matching prototype visuals) or ₹X.YY when fractional.
 */
export function formatInr(paise: number): string {
  const rounded = Math.round(paise);
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? '-' : '';
  if (abs % 100 === 0) {
    return `${sign}₹${Math.trunc(abs / 100)}`;
  }
  return `${sign}₹${(abs / 100).toFixed(2)}`;
}

export function calculateBillTotals(input: BillTotalsInput): BillTotalsResult {
  let totalQty = 0;
  let subtotalPaise = 0;

  for (const line of input.lines) {
    const qty = Math.max(0, Math.trunc(line.qty));
    const ratePaise = Math.max(0, Math.trunc(line.ratePaise));
    totalQty += qty;
    subtotalPaise += qty * ratePaise;
  }

  const expressPct = Math.min(100, Math.max(0, Math.trunc(input.expressPct)));
  const expressSurchargePaise = input.express ? Math.round((subtotalPaise * expressPct) / 100) : 0;

  const maxDiscount = subtotalPaise + expressSurchargePaise;
  const discountPaise = Math.min(Math.max(0, Math.trunc(input.discountPaise)), maxDiscount);

  const taxablePaise = subtotalPaise + expressSurchargePaise - discountPaise;
  const gstRateBps = Math.min(10000, Math.max(0, Math.trunc(input.gstRateBps)));
  const gstPaise = input.gstEnabled ? Math.round((taxablePaise * gstRateBps) / 10000) : 0;

  const totalPaise = taxablePaise + gstPaise;

  return {
    totalQty,
    subtotalPaise,
    expressSurchargePaise,
    discountPaise,
    taxablePaise,
    gstPaise,
    totalPaise
  };
}

export function computePaymentStatus(
  totalPaise: number,
  paidPaise: number
): 'unpaid' | 'partial' | 'paid' {
  if (paidPaise <= 0) return 'unpaid';
  if (paidPaise >= totalPaise) return 'paid';
  return 'partial';
}
