import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  forbiddenResponse,
  getSession,
  unauthorizedResponse,
  verifyCsrf
} from '@/lib/auth/session';
import { computePaymentStatus } from '@/lib/money';
import { safeText } from '@/lib/validation/common';

const restoreSchema = z.object({
  version: z.number().int().min(1),
  shop: z
    .object({
      name: safeText(100),
      phone: safeText(20).optional().default(''),
      address: safeText(200).optional().default(''),
      gstin: safeText(15).optional().default('')
    })
    .optional(),
  config: z.record(z.unknown()).optional(),
  counters: z
    .array(
      z.object({
        scope: z.string().min(1).max(32),
        nextValue: z.number().int().min(1),
        prefix: z.string().max(8).default(''),
        resetPolicy: z.enum(['none', 'yearly_fy', 'yearly_cal']).default('none')
      })
    )
    .optional(),
  orders: z
    .array(
      z.object({
        billNumber: z.string().min(1).max(40),
        billSeq: z.number().int().min(0),
        customerName: z.string().min(1).max(80),
        customerPhone: z.string().max(20).optional().default(''),
        shopSnap: z.record(z.unknown()).optional(),
        status: z.enum(['received', 'ready', 'delivered', 'cancelled']),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        subtotalPaise: z.number().int().min(0),
        express: z.boolean().default(false),
        expressPct: z.number().int().min(0).default(0),
        expressSurchargePaise: z.number().int().min(0).default(0),
        discountPaise: z.number().int().min(0).default(0),
        gstEnabled: z.boolean().default(false),
        gstRateBps: z.number().int().min(0).default(0),
        gstPaise: z.number().int().min(0).default(0),
        totalPaise: z.number().int().min(0),
        paidPaise: z.number().int().min(0).default(0),
        cancelReason: z.string().nullable().optional(),
        lines: z
          .array(
            z.object({
              garmentName: z.string().min(1).max(80),
              serviceName: z.string().min(1).max(80),
              serviceCode: z.string().max(10).default('DC'),
              isCustom: z.boolean().default(false),
              qty: z.number().int().min(1),
              ratePaise: z.number().int().min(0),
              lineTotalPaise: z.number().int().min(0),
              lineNote: z.string().optional().default('')
            })
          )
          .min(1),
        payments: z
          .array(
            z.object({
              mode: z.enum(['Cash', 'UPI', 'Card']),
              amountPaise: z.number().int().min(0),
              isRefund: z.boolean().default(false),
              note: z.string().optional().default(''),
              receivedAt: z.string().optional()
            })
          )
          .optional()
          .default([])
      })
    )
    .optional(),
  labelTasks: z
    .array(
      z.object({
        billNumber: z.string().min(1),
        customerName: z.string().min(1),
        tagged: z.boolean(),
        items: z.array(
          z.object({
            itemName: z.string().min(1),
            serviceCode: z.string().max(10),
            qty: z.number().int().min(1),
            checked: z.boolean()
          })
        )
      })
    )
    .optional()
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }
  if (session.role !== 'owner') {
    return forbiddenResponse('Only Shop Owner can restore a full backup');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON backup payload' }, { status: 400 });
  }

  const parsed = restoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Backup format validation failed' },
      { status: 400 }
    );
  }

  const snap = parsed.data;
  const shopId = session.shopId;

  const summary = await prisma.$transaction(async (tx) => {
    if (snap.shop && snap.shop.name.trim()) {
      await tx.shop.update({
        where: { id: shopId },
        data: {
          name: snap.shop.name.trim(),
          phone: snap.shop.phone,
          address: snap.shop.address,
          gstin: snap.shop.gstin
        }
      });
    }

    if (snap.config) {
      await tx.setting.upsert({
        where: { shopId_key: { shopId, key: 'pos_config' } },
        update: { valueJson: snap.config as never },
        create: { shopId, key: 'pos_config', valueJson: snap.config as never }
      });
    }

    if (snap.counters && snap.counters.length > 0) {
      for (const c of snap.counters) {
        await tx.billCounter.upsert({
          where: { shopId_scope: { shopId, scope: c.scope } },
          update: {
            nextValue: c.nextValue,
            prefix: c.prefix,
            resetPolicy: c.resetPolicy
          },
          create: {
            shopId,
            scope: c.scope,
            nextValue: c.nextValue,
            prefix: c.prefix,
            resetPolicy: c.resetPolicy
          }
        });
      }
    }

    let restoredOrders = 0;
    if (snap.orders) {
      // Clear existing shop orders/labels before restoring snapshot
      await tx.labelItem.deleteMany({ where: { shopId } });
      await tx.labelTask.deleteMany({ where: { shopId } });
      await tx.payment.deleteMany({ where: { shopId } });
      await tx.orderLine.deleteMany({ where: { shopId } });
      await tx.order.deleteMany({ where: { shopId } });

      const labelMap = new Map((snap.labelTasks || []).map((lt) => [lt.billNumber, lt]));

      for (const o of snap.orders) {
        let customerId: string | null = null;
        if (o.customerPhone && /^[6-9]\d{9}$/.test(o.customerPhone)) {
          const cust = await tx.customer.upsert({
            where: { shopId_phone: { shopId, phone: o.customerPhone } },
            update: { name: o.customerName, deletedAt: null },
            create: { shopId, name: o.customerName, phone: o.customerPhone }
          });
          customerId = cust.id;
        }

        const createdOrder = await tx.order.create({
          data: {
            shopId,
            customerId,
            billNumber: o.billNumber,
            billSeq: o.billSeq,
            customerNameSnap: o.customerName,
            customerPhoneSnap: o.customerPhone,
            shopSnapJson: (o.shopSnap || { name: snap.shop?.name || session.shopName }) as never,
            status: o.status,
            dueDate: o.dueDate,
            businessDate: o.businessDate,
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
            paymentStatus: computePaymentStatus(o.totalPaise, o.paidPaise),
            cancelReason: o.cancelReason ?? null,
            createdById: session.userId
          }
        });

        for (const l of o.lines) {
          await tx.orderLine.create({
            data: {
              shopId,
              orderId: createdOrder.id,
              garmentNameSnap: l.garmentName,
              serviceNameSnap: l.serviceName,
              serviceCodeSnap: l.serviceCode,
              isCustom: l.isCustom,
              qty: l.qty,
              ratePaise: l.ratePaise,
              lineTotalPaise: l.lineTotalPaise,
              lineNote: l.lineNote
            }
          });
        }

        for (const p of o.payments) {
          await tx.payment.create({
            data: {
              shopId,
              orderId: createdOrder.id,
              mode: p.mode,
              amountPaise: p.amountPaise,
              isRefund: p.isRefund,
              note: p.note,
              receivedAt: p.receivedAt ? new Date(p.receivedAt) : new Date(),
              receivedById: session.userId
            }
          });
        }

        const lt = labelMap.get(o.billNumber);
        if (lt && o.status !== 'cancelled') {
          const createdLt = await tx.labelTask.create({
            data: {
              shopId,
              orderId: createdOrder.id,
              billNumber: lt.billNumber,
              customerName: lt.customerName,
              tagged: lt.tagged
            }
          });
          for (const li of lt.items) {
            await tx.labelItem.create({
              data: {
                shopId,
                labelTaskId: createdLt.id,
                itemName: li.itemName,
                serviceCode: li.serviceCode,
                qty: li.qty,
                checked: li.checked
              }
            });
          }
        }

        restoredOrders += 1;
      }
    }

    await tx.auditLog.create({
      data: {
        shopId,
        actorUserId: session.userId,
        entityType: 'backup',
        entityId: shopId,
        action: 'restore',
        diffJson: { restoredOrders }
      }
    });

    return { restoredOrders };
  });

  return NextResponse.json({ ok: true, ...summary });
}
