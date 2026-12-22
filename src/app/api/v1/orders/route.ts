import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getSession, unauthorizedResponse, verifyCsrf } from '@/lib/auth/session';
import { todayIstIso } from '@/lib/dates';
import { createOrderInTx, createOrderSchema } from '@/lib/orders/create-order';
import { serializeOrder } from '@/lib/orders/serializer';

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  const { searchParams } = new URL(req.url);
  const filter = searchParams.get('filter') || 'all'; // active | history | overdue | cancelled | all
  const q = (searchParams.get('q') || '').trim();
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 24)));
  const today = todayIstIso();

  const where: Prisma.OrderWhereInput = { shopId: session.shopId };

  if (filter === 'active') {
    where.status = { in: ['received', 'ready'] };
  } else if (filter === 'history') {
    where.status = 'delivered';
  } else if (filter === 'cancelled') {
    where.status = 'cancelled';
  } else if (filter === 'overdue') {
    where.status = { in: ['received', 'ready'] };
    where.dueDate = { lt: today };
  } else {
    where.status = { not: 'cancelled' };
  }

  if (q) {
    where.OR = [
      { billNumber: { contains: q, mode: 'insensitive' } },
      { customerNameSnap: { contains: q, mode: 'insensitive' } },
      { customerPhoneSnap: { contains: q } }
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { receivedAt: 'desc' } }
      }
    })
  ]);

  return NextResponse.json({
    items: rows.map(serializeOrder),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit))
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction((tx) =>
      createOrderInTx(tx, {
        shopId: session.shopId,
        actorUserId: session.userId,
        actorRole: session.role,
        input: parsed.data
      })
    );

    return NextResponse.json(result, { status: result.idempotentHit ? 200 : 201 });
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
    console.error('Create order failed:', err);
    return NextResponse.json({ error: 'Failed to create bill' }, { status: 500 });
  }
}
