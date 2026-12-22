import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  canCancelOrder,
  forbiddenResponse,
  getSession,
  unauthorizedResponse,
  verifyCsrf
} from '@/lib/auth/session';
import { serializeOrder } from '@/lib/orders/serializer';
import { safeText } from '@/lib/validation/common';

const cancelOrderSchema = z.object({
  reason: safeText(250).refine(
    (s) => s.length >= 3,
    'Cancellation reason is required (min 3 chars)'
  )
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }
  if (!canCancelOrder(session.role)) {
    return forbiddenResponse('Only Owner or Manager can cancel bills');
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = cancelOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Reason is required' },
      { status: 400 }
    );
  }

  const existing = await prisma.order.findFirst({
    where: { id, shopId: session.shopId }
  });
  if (!existing) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }
  if (existing.status === 'cancelled') {
    return NextResponse.json({ error: 'Order is already cancelled' }, { status: 400 });
  }

  const cancelled = await prisma.$transaction(async (tx) => {
    const order = await tx.order.update({
      where: { id: existing.id },
      data: {
        status: 'cancelled',
        cancelReason: parsed.data.reason,
        cancelledAt: new Date(),
        cancelledById: session.userId
      },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { receivedAt: 'desc' } }
      }
    });

    await tx.labelTask.deleteMany({
      where: { shopId: session.shopId, orderId: existing.id }
    });

    await tx.auditLog.create({
      data: {
        shopId: session.shopId,
        actorUserId: session.userId,
        entityType: 'order',
        entityId: order.id,
        action: 'cancel',
        reason: parsed.data.reason,
        diffJson: {
          billNumber: order.billNumber,
          previousStatus: existing.status,
          totalPaise: order.totalPaise
        }
      }
    });

    return order;
  });

  return NextResponse.json({ order: serializeOrder(cancelled) });
}
