import type { LabelItem, LabelTask, Order, OrderLine, Payment } from '@prisma/client';
import { formatNiceIstDate } from '@/lib/dates';
import { DEFAULT_SHOP_SETTINGS } from '@/lib/catalog/defaults';

export interface PosConfig {
  lang: 'en' | 'mr' | 'hi';
  footer: string;
  waTpl: string;
  defaultDueDays: number;
  expressPct: number;
  gstOn: boolean;
  gstRatePct: number;
  maxStaffDiscountPct: number;
  maxStaffDiscountPaise: number;
  unclaimedReminderDays: number;
  labelServiceIds: string[];
}

export function parsePosConfig(raw: unknown): PosConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const lang = obj.lang === 'mr' || obj.lang === 'hi' ? obj.lang : 'en';
  return {
    lang,
    footer: typeof obj.footer === 'string' ? obj.footer : DEFAULT_SHOP_SETTINGS.footer,
    waTpl: typeof obj.waTpl === 'string' ? obj.waTpl : DEFAULT_SHOP_SETTINGS.waTpl,
    defaultDueDays:
      typeof obj.defaultDueDays === 'number'
        ? Math.min(7, Math.max(1, Math.trunc(obj.defaultDueDays)))
        : DEFAULT_SHOP_SETTINGS.defaultDueDays,
    expressPct:
      typeof obj.expressPct === 'number'
        ? Math.min(100, Math.max(0, Math.trunc(obj.expressPct)))
        : DEFAULT_SHOP_SETTINGS.expressPct,
    gstOn: typeof obj.gstOn === 'boolean' ? obj.gstOn : DEFAULT_SHOP_SETTINGS.gstOn,
    gstRatePct:
      typeof obj.gstRatePct === 'number'
        ? Math.min(100, Math.max(0, Math.trunc(obj.gstRatePct)))
        : DEFAULT_SHOP_SETTINGS.gstRatePct,
    maxStaffDiscountPct:
      typeof obj.maxStaffDiscountPct === 'number'
        ? Math.min(100, Math.max(0, Math.trunc(obj.maxStaffDiscountPct)))
        : DEFAULT_SHOP_SETTINGS.maxStaffDiscountPct,
    maxStaffDiscountPaise:
      typeof obj.maxStaffDiscountPaise === 'number'
        ? Math.max(0, Math.trunc(obj.maxStaffDiscountPaise))
        : DEFAULT_SHOP_SETTINGS.maxStaffDiscountPaise,
    unclaimedReminderDays:
      typeof obj.unclaimedReminderDays === 'number'
        ? Math.min(90, Math.max(1, Math.trunc(obj.unclaimedReminderDays)))
        : DEFAULT_SHOP_SETTINGS.unclaimedReminderDays,
    labelServiceIds: Array.isArray(obj.labelServiceIds)
      ? obj.labelServiceIds.filter((v): v is string => typeof v === 'string')
      : []
  };
}

export type OrderWithRelations = Order & {
  lines: OrderLine[];
  payments: Payment[];
};

export function serializeOrder(o: OrderWithRelations) {
  const netPayments = o.payments.filter((p) => !p.isRefund);
  const lastMode = netPayments.length > 0 ? netPayments[0]!.mode : null;
  const shopSnap =
    o.shopSnapJson && typeof o.shopSnapJson === 'object'
      ? (o.shopSnapJson as Record<string, unknown>)
      : {};

  return {
    id: o.id,
    clientUuid: o.clientUuid,
    billNumber: o.billNumber,
    billSeq: o.billSeq,
    customerId: o.customerId,
    customerName: o.customerNameSnap,
    customerPhone: o.customerPhoneSnap,
    shopSnap: {
      name: typeof shopSnap.name === 'string' ? shopSnap.name : '',
      phone: typeof shopSnap.phone === 'string' ? shopSnap.phone : '',
      address: typeof shopSnap.address === 'string' ? shopSnap.address : '',
      gstin: typeof shopSnap.gstin === 'string' ? shopSnap.gstin : '',
      footer: typeof shopSnap.footer === 'string' ? shopSnap.footer : ''
    },
    status: o.status,
    dueDate: o.dueDate,
    dueNice: formatNiceIstDate(o.dueDate),
    businessDate: o.businessDate,
    createdNice: formatNiceIstDate(o.businessDate),
    subtotalPaise: o.subtotalPaise,
    express: o.express,
    expressPct: o.expressPct,
    expressSurchargePaise: o.expressSurchargePaise,
    discountPaise: o.discountPaise,
    gstEnabled: o.gstEnabled,
    gstRateBps: o.gstRateBps,
    gstPaise: o.gstPaise,
    totalPaise: o.totalPaise,
    paidPaise: o.paidPaise,
    balancePaise: Math.max(0, o.totalPaise - o.paidPaise),
    paymentStatus: o.paymentStatus,
    lastPaymentMode: o.paymentStatus === 'unpaid' ? null : lastMode,
    cancelReason: o.cancelReason,
    cancelledAt: o.cancelledAt ? o.cancelledAt.toISOString() : null,
    deliveredAt: o.deliveredAt ? o.deliveredAt.toISOString() : null,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    lines: o.lines.map((l) => ({
      id: l.id,
      garmentId: l.garmentId,
      serviceId: l.serviceId,
      garmentName: l.garmentNameSnap,
      serviceName: l.serviceNameSnap,
      serviceCode: l.serviceCodeSnap,
      isCustom: l.isCustom,
      qty: l.qty,
      ratePaise: l.ratePaise,
      lineTotalPaise: l.lineTotalPaise,
      lineNote: l.lineNote
    })),
    payments: o.payments.map((p) => ({
      id: p.id,
      mode: p.mode,
      amountPaise: p.amountPaise,
      isRefund: p.isRefund,
      note: p.note,
      receivedAt: p.receivedAt.toISOString()
    }))
  };
}

export type LabelTaskWithItems = LabelTask & { items: LabelItem[] };

export function serializeLabelTask(lt: LabelTaskWithItems) {
  return {
    id: lt.id,
    orderId: lt.orderId,
    billNumber: lt.billNumber,
    customerName: lt.customerName,
    tagged: lt.tagged,
    taggedAt: lt.taggedAt ? lt.taggedAt.toISOString() : null,
    createdAt: lt.createdAt.toISOString(),
    updatedAt: lt.updatedAt.toISOString(),
    items: lt.items.map((it) => ({
      id: it.id,
      orderLineId: it.orderLineId,
      serviceId: it.serviceId,
      itemName: it.itemName,
      serviceCode: it.serviceCode,
      qty: it.qty,
      checked: it.checked
    }))
  };
}
