import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSession, unauthorizedResponse, verifyCsrf } from '@/lib/auth/session';
import { computePaymentStatus } from '@/lib/money';
import { serializeOrder } from '@/lib/orders/serializer';
import { safeText } from '@/lib/validation/common';

const paymentSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('pay'),
    mode: z.enum(['Cash', 'UPI', 'Card']),
    amountPaise: z.number().int().min(1).max(10_000_000).optional(),
    clientOpId: z.string().min(8).max(80).optional(),
    note: safeText(120).optional().default('')
  }),
  z.object({
    action: z.literal('mark_unpaid'),
    reason: safeText(160).optional().default('Marked unpaid at counter')
  })
]);

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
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

  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid payment payload' },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, shopId: session.shopId },
        include: { payments: { orderBy: { receivedAt: 'desc' } } }
      });
      if (!order) throw new Error('NOT_FOUND');
      if (order.status === 'cancelled') throw new Error('CANCELLED');

      if (parsed.data.action === 'pay') {
        if (parsed.data.clientOpId) {
          const dup = await tx.payment.findUnique({
            where: {
              shopId_clientOpId: { shopId: session.shopId, clientOpId: parsed.data.clientOpId }
            }
          });
          if (dup) {
            const current = await tx.order.findUniqueOrThrow({
              where: { id: order.id },
              include: {
                lines: { orderBy: { createdAt: 'asc' } },
                payments: { orderBy: { receivedAt: 'desc' } }
              }
            });
            return serializeOrder(current);
          }
        }

        const remaining = Math.max(0, order.totalPaise - order.paidPaise);
        const amountPaise = parsed.data.amountPaise ?? remaining;
        if (amountPaise <= 0) throw new Error('ALREADY_PAID');

        await tx.payment.create({
          data: {
            shopId: session.shopId,
            orderId: order.id,
            clientOpId: parsed.data.clientOpId ?? null,
            mode: parsed.data.mode,
            amountPaise,
            isRefund: false,
            note: parsed.data.note,
            receivedById: session.userId
          }
        });

        const newPaid = order.paidPaise + amountPaise;
        const updated = await tx.order.update({
          where: { id: order.id },
          data: {
            paidPaise: newPaid,
            paymentStatus: computePaymentStatus(order.totalPaise, newPaid)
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
            entityType: 'payment',
            entityId: order.id,
            action: 'payment_received',
            diffJson: {
              mode: parsed.data.mode,
              amountPaise,
              paidPaise: newPaid,
              paymentStatus: updated.paymentStatus
            }
          }
        });

        return serializeOrder(updated);
      } else {
        if (order.paidPaise > 0) {
          const lastMode = order.payments.find((p) => !p.isRefund)?.mode ?? 'Cash';
          await tx.payment.create({
            data: {
              shopId: session.shopId,
              orderId: order.id,
              mode: lastMode,
              amountPaise: order.paidPaise,
              isRefund: true,
              note: parsed.data.reason,
              receivedById: session.userId
            }
          });
        }

        const updated = await tx.order.update({
          where: { id: order.id },
          data: {
            paidPaise: 0,
            paymentStatus: 'unpaid'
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
            entityType: 'payment',
            entityId: order.id,
            action: 'marked_unpaid',
            reason: parsed.data.reason,
            diffJson: { previousPaidPaise: order.paidPaise }
          }
        });

        return serializeOrder(updated);
      }
    });

    return NextResponse.json({ order: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'NOT_FOUND')
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    if (msg === 'CANCELLED') {
      return NextResponse.json(
        { error: 'Cannot record payment on cancelled bill' },
        { status: 400 }
      );
    }
    if (msg === 'ALREADY_PAID') {
      return NextResponse.json({ error: 'Order is already fully paid' }, { status: 400 });
    }
    console.error('Payment failed:', err);
    return NextResponse.json({ error: 'Failed to update payment' }, { status: 500 });
  }
}
