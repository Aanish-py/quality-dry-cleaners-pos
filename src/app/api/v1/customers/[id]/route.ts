import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSession, unauthorizedResponse, verifyCsrf } from '@/lib/auth/session';
import { serializeOrder } from '@/lib/orders/serializer';
import { requiredPhoneSchema, safeText } from '@/lib/validation/common';

const updateCustomerSchema = z.object({
  name: safeText(80)
    .refine((s) => s.length >= 1, 'Name is required')
    .optional(),
  phone: requiredPhoneSchema.optional(),
  notes: safeText(400).optional()
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  const customer = await prisma.customer.findFirst({
    where: { id, shopId: session.shopId, deletedAt: null },
    include: {
      orders: {
        orderBy: { createdAt: 'desc' },
        include: {
          lines: { orderBy: { createdAt: 'asc' } },
          payments: { orderBy: { receivedAt: 'desc' } }
        }
      }
    }
  });

  if (!customer) {
    return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
  }

  const activeOrders = customer.orders.filter((o) => o.status !== 'cancelled');
  const duesPaise = activeOrders.reduce((s, o) => s + Math.max(0, o.totalPaise - o.paidPaise), 0);
  const totalSpentPaise = activeOrders.reduce((s, o) => s + o.totalPaise, 0);

  return NextResponse.json({
    customer: {
      id: customer.id,
      name: customer.name,
      phone: customer.phone ?? '',
      notes: customer.notes,
      orderCount: activeOrders.length,
      totalSpentPaise,
      duesPaise
    },
    orders: customer.orders.map(serializeOrder)
  });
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

  const parsed = updateCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const existing = await prisma.customer.findFirst({
    where: { id, shopId: session.shopId, deletedAt: null }
  });
  if (!existing) {
    return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
  }

  try {
    const updated = await prisma.customer.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {})
      }
    });

    await prisma.auditLog.create({
      data: {
        shopId: session.shopId,
        actorUserId: session.userId,
        entityType: 'customer',
        entityId: updated.id,
        action: 'update',
        diffJson: parsed.data
      }
    });

    return NextResponse.json({
      customer: {
        id: updated.id,
        name: updated.name,
        phone: updated.phone ?? '',
        notes: updated.notes
      }
    });
  } catch {
    return NextResponse.json(
      { error: 'Another customer already uses this phone number' },
      { status: 409 }
    );
  }
}
