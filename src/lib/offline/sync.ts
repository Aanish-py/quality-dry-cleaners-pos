import type {
  BootstrapPayload,
  DraftLine,
  LabelTaskDto,
  Lang,
  OrderDto,
  PaymentMode
} from '@/types/pos';
import { calculateBillTotals, computePaymentStatus } from '@/lib/money';
import { formatNiceIstDate, todayIstIso } from '@/lib/dates';
import { localizedName } from '@/lib/i18n/translations';
import { getPendingOutboxOps, markOutboxOpFailed, removeOutboxOps } from './db';

export function newClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cli-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildLocalOfflineOrder(params: {
  data: BootstrapPayload;
  lang: Lang;
  clientUuid: string;
  custName: string;
  custPhone: string;
  dueDate: string;
  express: boolean;
  discountPaise: number;
  advancePayment?: { mode: PaymentMode; amountPaise: number };
  lines: DraftLine[];
}): { order: OrderDto; labelTask: LabelTaskDto | null } {
  const { data, lang, clientUuid, custName, custPhone, dueDate, express, discountPaise, lines } =
    params;

  const svcMap = new Map(data.catalog.services.map((s) => [s.id, s]));
  const garmentMap = new Map(data.catalog.garments.map((g) => [g.id, g]));

  const resolvedLines = lines.map((l, idx) => {
    const svc = svcMap.get(l.serviceId);
    const g = !l.isCustom && l.garmentId ? garmentMap.get(l.garmentId) : null;
    const garmentName = g ? localizedName(g, lang) : l.customName?.trim() || 'Custom item';
    const serviceName = svc ? localizedName(svc, lang) : '';
    const serviceCode = svc?.code ?? '';

    return {
      id: `off-line-${clientUuid}-${idx}`,
      garmentId: l.garmentId,
      serviceId: l.serviceId,
      garmentName,
      serviceName,
      serviceCode,
      isCustom: !g,
      qty: l.qty,
      ratePaise: l.ratePaise,
      lineTotalPaise: l.qty * l.ratePaise,
      lineNote: l.lineNote ?? ''
    };
  });

  const totals = calculateBillTotals({
    lines: resolvedLines.map((l) => ({ qty: l.qty, ratePaise: l.ratePaise })),
    express,
    expressPct: data.config.expressPct,
    discountPaise,
    gstEnabled: data.config.gstOn,
    gstRateBps: data.config.gstRatePct * 100
  });

  const shortToken = `OFF-${clientUuid.slice(-4).toUpperCase()}`;
  const nowIso = new Date().toISOString();
  const today = todayIstIso();
  const walkIn = lang === 'mr' || lang === 'hi' ? 'ग्राहक' : 'Walk-in customer';
  const finalName = custName.trim() || walkIn;

  const advPaid = params.advancePayment
    ? Math.min(params.advancePayment.amountPaise, totals.totalPaise)
    : 0;

  const order: OrderDto = {
    id: `temp-${clientUuid}`,
    clientUuid,
    billNumber: shortToken,
    billSeq: 0,
    customerId: null,
    customerName: finalName,
    customerPhone: custPhone.trim(),
    shopSnap: {
      name: data.shop.name,
      phone: data.shop.phone,
      address: data.shop.address,
      gstin: data.shop.gstin,
      footer: data.config.footer
    },
    status: 'received',
    dueDate,
    dueNice: formatNiceIstDate(dueDate),
    businessDate: today,
    createdNice: formatNiceIstDate(today),
    subtotalPaise: totals.subtotalPaise,
    express,
    expressPct: express ? data.config.expressPct : 0,
    expressSurchargePaise: totals.expressSurchargePaise,
    discountPaise: totals.discountPaise,
    gstEnabled: data.config.gstOn,
    gstRateBps: data.config.gstOn ? data.config.gstRatePct * 100 : 0,
    gstPaise: totals.gstPaise,
    totalPaise: totals.totalPaise,
    paidPaise: advPaid,
    balancePaise: Math.max(0, totals.totalPaise - advPaid),
    paymentStatus: computePaymentStatus(totals.totalPaise, advPaid),
    lastPaymentMode: advPaid > 0 && params.advancePayment ? params.advancePayment.mode : null,
    cancelReason: null,
    cancelledAt: null,
    deliveredAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    lines: resolvedLines,
    payments:
      advPaid > 0 && params.advancePayment
        ? [
            {
              id: `off-pay-${clientUuid}`,
              mode: params.advancePayment.mode,
              amountPaise: advPaid,
              isRefund: false,
              note: 'Advance (offline)',
              receivedAt: nowIso
            }
          ]
        : []
  };

  const labelSvcSet = new Set(data.config.labelServiceIds);
  const tagLines = resolvedLines.filter((l) => l.serviceId && labelSvcSet.has(l.serviceId));

  const labelTask: LabelTaskDto | null =
    tagLines.length > 0
      ? {
          id: `temp-lbl-${clientUuid}`,
          orderId: order.id,
          billNumber: shortToken,
          customerName: finalName,
          tagged: false,
          taggedAt: null,
          updatedAt: nowIso,
          items: tagLines.map((tl, idx) => ({
            id: `temp-li-${clientUuid}-${idx}`,
            orderLineId: tl.id,
            serviceId: tl.serviceId,
            itemName: tl.garmentName,
            serviceCode: tl.serviceCode,
            qty: tl.qty,
            checked: false
          }))
        }
      : null;

  return { order, labelTask };
}

export interface FlushSyncResult {
  syncedCount: number;
  failedCount: number;
  remainingCount: number;
}

export async function flushOutbox(shopId: string, csrfToken: string): Promise<FlushSyncResult> {
  const ops = await getPendingOutboxOps(shopId);
  if (ops.length === 0) {
    return { syncedCount: 0, failedCount: 0, remainingCount: 0 };
  }

  const res = await fetch('/api/v1/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken
    },
    body: JSON.stringify({
      ops: ops.map((op) => ({
        clientOpId: op.clientOpId,
        opType: op.opType,
        payload: op.payload
      }))
    })
  });

  if (!res.ok) {
    throw new Error(`Sync HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    results: Array<{
      clientOpId: string;
      status: 'applied' | 'duplicate' | 'error';
      error?: string;
    }>;
  };

  const doneIds: number[] = [];
  let failedCount = 0;

  for (const r of json.results || []) {
    const match = ops.find((o) => o.clientOpId === r.clientOpId);
    if (!match || match.id === undefined) continue;
    if (r.status === 'applied' || r.status === 'duplicate') {
      doneIds.push(match.id);
    } else {
      failedCount += 1;
      await markOutboxOpFailed(match.id, r.error || 'Sync failed');
    }
  }

  await removeOutboxOps(doneIds);
  const remaining = await getPendingOutboxOps(shopId);

  return {
    syncedCount: doneIds.length,
    failedCount,
    remainingCount: remaining.length
  };
}
