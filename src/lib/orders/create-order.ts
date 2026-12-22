import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { allocateNextBillNumber } from './bill-counter';
import { parsePosConfig, serializeLabelTask, serializeOrder } from './serializer';
import { addDaysIst, todayIstIso } from '@/lib/dates';
import { calculateBillTotals, computePaymentStatus } from '@/lib/money';
import { isoDateSchema, optionalPhoneSchema, safeText } from '@/lib/validation/common';

export const createOrderLineSchema = z.object({
  garmentId: z.string().min(1).nullable().optional(),
  serviceId: z.string().min(1),
  customName: safeText(80).optional(),
  isCustom: z.boolean().default(false),
  qty: z.number().int().min(1).max(500),
  ratePaise: z.number().int().min(0).max(10_000_000),
  lineNote: safeText(160).optional().default('')
});

export const createOrderSchema = z.object({
  clientUuid: z.string().min(8).max(80).optional(),
  customerName: safeText(80).optional().default(''),
  customerPhone: optionalPhoneSchema.optional().default(''),
  dueDays: z.number().int().min(1).max(30).optional(),
  dueDate: isoDateSchema.optional(),
  express: z.boolean().default(false),
  discountPaise: z.number().int().min(0).max(10_000_000).default(0),
  lang: z.enum(['en', 'mr', 'hi']).optional(),
  advancePayment: z
    .object({
      mode: z.enum(['Cash', 'UPI', 'Card']),
      amountPaise: z.number().int().min(1).max(10_000_000),
      note: safeText(120).optional().default('')
    })
    .optional(),
  lines: z.array(createOrderLineSchema).min(1, 'Bill must have at least one item').max(200)
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

const WALK_IN_LABEL = {
  en: 'Walk-in customer',
  mr: 'ग्राहक',
  hi: 'ग्राहक'
};

export async function createOrderInTx(
  tx: Prisma.TransactionClient,
  params: {
    shopId: string;
    actorUserId: string;
    actorRole: 'owner' | 'manager' | 'staff';
    input: CreateOrderInput;
  }
) {
  const { shopId, actorUserId, actorRole, input } = params;

  // Idempotency check for offline/retried submissions
  if (input.clientUuid) {
    const existing = await tx.order.findUnique({
      where: { shopId_clientUuid: { shopId, clientUuid: input.clientUuid } },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { receivedAt: 'desc' } },
        labelTask: { include: { items: true } }
      }
    });
    if (existing) {
      return {
        idempotentHit: true,
        order: serializeOrder(existing),
        labelTask: existing.labelTask ? serializeLabelTask(existing.labelTask) : null
      };
    }
  }

  const [shop, settingRow, services, garments] = await Promise.all([
    tx.shop.findUnique({ where: { id: shopId } }),
    tx.setting.findUnique({ where: { shopId_key: { shopId, key: 'pos_config' } } }),
    tx.service.findMany({ where: { shopId } }),
    tx.garment.findMany({ where: { shopId } })
  ]);

  if (!shop) {
    throw new Error('SHOP_NOT_FOUND');
  }

  const config = parsePosConfig(settingRow?.valueJson);
  const lang = input.lang ?? config.lang;
  const svcMap = new Map(services.map((s) => [s.id, s]));
  const garmentMap = new Map(garments.map((g) => [g.id, g]));

  const resolvedLines = input.lines.map((line) => {
    const svc = svcMap.get(line.serviceId);
    if (!svc) {
      throw new Error(`INVALID_SERVICE:${line.serviceId}`);
    }
    const garment = !line.isCustom && line.garmentId ? garmentMap.get(line.garmentId) : null;
    if (!line.isCustom && line.garmentId && !garment) {
      throw new Error(`INVALID_GARMENT:${line.garmentId}`);
    }

    const garmentNameSnap = garment
      ? lang === 'mr'
        ? garment.nameMr
        : lang === 'hi'
          ? garment.nameHi
          : garment.nameEn
      : line.customName?.trim() || 'Custom item';

    const serviceNameSnap = lang === 'mr' ? svc.nameMr : lang === 'hi' ? svc.nameHi : svc.nameEn;

    return {
      garmentId: garment ? garment.id : null,
      serviceId: svc.id,
      garmentNameSnap,
      serviceNameSnap,
      serviceCodeSnap: svc.code,
      isCustom: !garment,
      qty: line.qty,
      ratePaise: line.ratePaise,
      lineTotalPaise: line.qty * line.ratePaise,
      lineNote: line.lineNote ?? ''
    };
  });

  const totals = calculateBillTotals({
    lines: resolvedLines.map((l) => ({ qty: l.qty, ratePaise: l.ratePaise })),
    express: input.express,
    expressPct: config.expressPct,
    discountPaise: input.discountPaise,
    gstEnabled: config.gstOn,
    gstRateBps: config.gstRatePct * 100
  });

  // RBAC: enforce staff discount ceiling on the server (capped by both % and fixed ₹ limit)
  if (actorRole === 'staff' && input.discountPaise > 0) {
    const base = totals.subtotalPaise + totals.expressSurchargePaise;
    const pctLimit = Math.round((base * config.maxStaffDiscountPct) / 100);
    const allowedMax = Math.min(config.maxStaffDiscountPaise, pctLimit);
    if (totals.discountPaise > allowedMax || input.discountPaise > allowedMax) {
      throw new Error('DISCOUNT_LIMIT_EXCEEDED');
    }
  }

  const customerName = input.customerName.trim() || WALK_IN_LABEL[lang];
  const customerPhone = input.customerPhone.trim();

  let customerId: string | null = null;
  if (customerPhone) {
    const cust = await tx.customer.upsert({
      where: { shopId_phone: { shopId, phone: customerPhone } },
      update: {
        name: input.customerName.trim() ? customerName : undefined,
        deletedAt: null
      },
      create: {
        shopId,
        name: customerName,
        phone: customerPhone
      }
    });
    customerId = cust.id;
  }

  const now = new Date();
  const businessDate = todayIstIso(now);
  const dueDate = input.dueDate ?? addDaysIst(input.dueDays ?? config.defaultDueDays, now);
  const counter = await allocateNextBillNumber(tx, shopId, now);

  const initialPaidPaise = input.advancePayment
    ? Math.min(input.advancePayment.amountPaise, totals.totalPaise)
    : 0;

  const order = await tx.order.create({
    data: {
      shopId,
      customerId,
      clientUuid: input.clientUuid ?? null,
      billNumber: counter.billNumber,
      billSeq: counter.billSeq,
      customerNameSnap: customerName,
      customerPhoneSnap: customerPhone,
      shopSnapJson: {
        name: shop.name,
        phone: shop.phone,
        address: shop.address,
        gstin: shop.gstin,
        footer: config.footer
      },
      status: 'received',
      dueDate,
      businessDate,
      subtotalPaise: totals.subtotalPaise,
      express: input.express,
      expressPct: input.express ? config.expressPct : 0,
      expressSurchargePaise: totals.expressSurchargePaise,
      discountPaise: totals.discountPaise,
      gstEnabled: config.gstOn,
      gstRateBps: config.gstOn ? config.gstRatePct * 100 : 0,
      gstPaise: totals.gstPaise,
      totalPaise: totals.totalPaise,
      paidPaise: initialPaidPaise,
      paymentStatus: computePaymentStatus(totals.totalPaise, initialPaidPaise),
      createdById: actorUserId
    }
  });

  const createdLines = [];
  for (const l of resolvedLines) {
    const created = await tx.orderLine.create({
      data: {
        shopId,
        orderId: order.id,
        ...l
      }
    });
    createdLines.push(created);
  }

  const createdPayments = [];
  if (input.advancePayment && initialPaidPaise > 0) {
    const payment = await tx.payment.create({
      data: {
        shopId,
        orderId: order.id,
        mode: input.advancePayment.mode,
        amountPaise: initialPaidPaise,
        note: input.advancePayment.note || 'Advance payment',
        receivedById: actorUserId
      }
    });
    createdPayments.push(payment);
  }

  // Create label task if any line uses a label-required service
  const labelServiceSet = new Set(config.labelServiceIds);
  const taggableLines = createdLines.filter((l) => l.serviceId && labelServiceSet.has(l.serviceId));

  let serializedLabel: ReturnType<typeof serializeLabelTask> | null = null;
  if (taggableLines.length > 0) {
    const lt = await tx.labelTask.create({
      data: {
        shopId,
        orderId: order.id,
        billNumber: order.billNumber,
        customerName: order.customerNameSnap,
        tagged: false
      }
    });

    const labelItems = [];
    for (const tl of taggableLines) {
      const li = await tx.labelItem.create({
        data: {
          shopId,
          labelTaskId: lt.id,
          orderLineId: tl.id,
          serviceId: tl.serviceId,
          itemName: tl.garmentNameSnap,
          serviceCode: tl.serviceCodeSnap,
          qty: tl.qty,
          checked: false
        }
      });
      labelItems.push(li);
    }

    serializedLabel = serializeLabelTask({ ...lt, items: labelItems });
  }

  await tx.auditLog.create({
    data: {
      shopId,
      actorUserId,
      entityType: 'order',
      entityId: order.id,
      action: 'create',
      diffJson: {
        billNumber: order.billNumber,
        totalPaise: order.totalPaise,
        itemCount: totals.totalQty
      }
    }
  });

  return {
    idempotentHit: false,
    order: serializeOrder({ ...order, lines: createdLines, payments: createdPayments }),
    labelTask: serializedLabel
  };
}
