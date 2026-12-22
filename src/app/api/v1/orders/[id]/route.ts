import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSession, unauthorizedResponse, verifyCsrf } from '@/lib/auth/session';
import { calculateBillTotals, computePaymentStatus } from '@/lib/money';
import { createOrderLineSchema } from '@/lib/orders/create-order';
import { parsePosConfig, serializeLabelTask, serializeOrder } from '@/lib/orders/serializer';
import { isoDateSchema, optionalPhoneSchema, safeText } from '@/lib/validation/common';

const patchOrderSchema = z.union([
  z.object({
    action: z.literal('status').optional(),
    status: z.enum(['received', 'ready', 'delivered'])
  }),
  z.object({
    action: z.literal('edit_bill'),
    customerName: safeText(80).optional().default(''),
    customerPhone: optionalPhoneSchema.optional().default(''),
    dueDate: isoDateSchema,
    express: z.boolean(),
    discountPaise: z.number().int().min(0).max(10_000_000),
    lang: z.enum(['en', 'mr', 'hi']).optional(),
    reason: safeText(250).optional().default('Edited at counter'),
    lines: z.array(createOrderLineSchema).min(1, 'Bill must have at least one item').max(200)
  })
]);

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  const order = await prisma.order.findFirst({
    where: { id, shopId: session.shopId },
    include: {
      lines: { orderBy: { createdAt: 'asc' } },
      payments: { orderBy: { receivedAt: 'desc' } }
    }
  });

  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  return NextResponse.json({ order: serializeOrder(order) });
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = patchOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid order update' },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const existing = await prisma.order.findFirst({
    where: { id, shopId: session.shopId },
    include: { lines: true }
  });
  if (!existing) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }
  if (existing.status === 'cancelled') {
    return NextResponse.json({ error: 'Cancelled bills cannot be modified' }, { status: 400 });
  }

  if (!('lines' in payload)) {
    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id: existing.id },
        data: {
          status: payload.status,
          deliveredAt: payload.status === 'delivered' ? new Date() : null
        },
        include: {
          lines: { orderBy: { createdAt: 'asc' } },
          payments: { orderBy: { receivedAt: 'desc' } }
        }
      });

      await tx.auditLog.create({
        data: {
          shopId: session.shopId,
          actorUserId: session.userId,
          entityType: 'order',
          entityId: order.id,
          action: 'status_change',
          diffJson: { from: existing.status, to: payload.status }
        }
      });

      return order;
    });

    return NextResponse.json({ order: serializeOrder(updated) });
  }

  if (existing.status === 'delivered') {
    return NextResponse.json(
      { error: 'Restore order to Active before editing items' },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const [settingRow, services, garments] = await Promise.all([
        tx.setting.findUnique({
          where: { shopId_key: { shopId: session.shopId, key: 'pos_config' } }
        }),
        tx.service.findMany({ where: { shopId: session.shopId } }),
        tx.garment.findMany({ where: { shopId: session.shopId } })
      ]);

      const config = parsePosConfig(settingRow?.valueJson);
      const lang = payload.lang ?? config.lang;
      const svcMap = new Map(services.map((s) => [s.id, s]));
      const garmentMap = new Map(garments.map((g) => [g.id, g]));

      const resolvedLines = payload.lines.map((line) => {
        const svc = svcMap.get(line.serviceId);
        if (!svc) throw new Error(`INVALID_SERVICE:${line.serviceId}`);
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

        const serviceNameSnap =
          lang === 'mr' ? svc.nameMr : lang === 'hi' ? svc.nameHi : svc.nameEn;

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

      const activeExpressPct = existing.expressPct > 0 ? existing.expressPct : config.expressPct;
      const totals = calculateBillTotals({
        lines: resolvedLines.map((l) => ({ qty: l.qty, ratePaise: l.ratePaise })),
        express: payload.express,
        expressPct: activeExpressPct,
        discountPaise: payload.discountPaise,
        gstEnabled: existing.gstEnabled,
        gstRateBps: existing.gstRateBps
      });

      if (session.role === 'staff' && payload.discountPaise > 0) {
        const base = totals.subtotalPaise + totals.expressSurchargePaise;
        const pctLimit = Math.round((base * config.maxStaffDiscountPct) / 100);
        const allowedMax = Math.min(config.maxStaffDiscountPaise, pctLimit);
        if (totals.discountPaise > allowedMax || payload.discountPaise > allowedMax) {
          throw new Error('DISCOUNT_LIMIT_EXCEEDED');
        }
      }

      const customerName = payload.customerName.trim() || existing.customerNameSnap;
      const customerPhone = payload.customerPhone.trim();
      let customerId = existing.customerId;
      if (customerPhone) {
        const cust = await tx.customer.upsert({
          where: { shopId_phone: { shopId: session.shopId, phone: customerPhone } },
          update: { name: customerName, deletedAt: null },
          create: { shopId: session.shopId, name: customerName, phone: customerPhone }
        });
        customerId = cust.id;
      }

      await tx.orderLine.deleteMany({ where: { orderId: existing.id, shopId: session.shopId } });
      const createdLines = [];
      for (const l of resolvedLines) {
        const cl = await tx.orderLine.create({
          data: { shopId: session.shopId, orderId: existing.id, ...l }
        });
        createdLines.push(cl);
      }

      const updatedOrder = await tx.order.update({
        where: { id: existing.id },
        data: {
          customerId,
          customerNameSnap: customerName,
          customerPhoneSnap: customerPhone,
          dueDate: payload.dueDate,
          express: payload.express,
          expressPct: payload.express ? activeExpressPct : 0,
          subtotalPaise: totals.subtotalPaise,
          expressSurchargePaise: totals.expressSurchargePaise,
          discountPaise: totals.discountPaise,
          gstPaise: totals.gstPaise,
          totalPaise: totals.totalPaise,
          paymentStatus: computePaymentStatus(totals.totalPaise, existing.paidPaise)
        },
        include: {
          lines: { orderBy: { createdAt: 'asc' } },
          payments: { orderBy: { receivedAt: 'desc' } }
        }
      });

      // Resync label checklist
      const labelServiceSet = new Set(config.labelServiceIds);
      const taggableLines = createdLines.filter(
        (l) => l.serviceId && labelServiceSet.has(l.serviceId)
      );

      let serializedLabel: ReturnType<typeof serializeLabelTask> | null = null;
      let removedLabelOrderId: string | null = null;

      const existingLabel = await tx.labelTask.findUnique({
        where: { orderId: existing.id }
      });

      if (taggableLines.length > 0) {
        const lt = existingLabel
          ? await tx.labelTask.update({
              where: { id: existingLabel.id },
              data: { customerName, tagged: false, taggedAt: null, taggedById: null }
            })
          : await tx.labelTask.create({
              data: {
                shopId: session.shopId,
                orderId: existing.id,
                billNumber: existing.billNumber,
                customerName,
                tagged: false
              }
            });

        await tx.labelItem.deleteMany({
          where: { labelTaskId: lt.id, shopId: session.shopId }
        });

        const labelItems = [];
        for (const tl of taggableLines) {
          const li = await tx.labelItem.create({
            data: {
              shopId: session.shopId,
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
      } else if (existingLabel) {
        await tx.labelTask.delete({ where: { id: existingLabel.id } });
        removedLabelOrderId = existing.id;
      }

      await tx.auditLog.create({
        data: {
          shopId: session.shopId,
          actorUserId: session.userId,
          entityType: 'order',
          entityId: existing.id,
          action: 'edit',
          reason: payload.reason,
          diffJson: {
            billNumber: existing.billNumber,
            beforeTotalPaise: existing.totalPaise,
            afterTotalPaise: totals.totalPaise,
            beforeLineCount: existing.lines.length,
            afterLineCount: createdLines.length
          }
        }
      });

      return {
        order: serializeOrder(updatedOrder),
        labelTask: serializedLabel,
        removedLabelOrderId
      };
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'DISCOUNT_LIMIT_EXCEEDED') {
      return NextResponse.json(
        { error: 'Discount exceeds staff limit. Manager or Owner approval required.' },
        { status: 403 }
      );
    }
    if (msg.startsWith('INVALID_')) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error('Edit bill failed:', err);
    return NextResponse.json({ error: 'Failed to update bill' }, { status: 500 });
  }
}
