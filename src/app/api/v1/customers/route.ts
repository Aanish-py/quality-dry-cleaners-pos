import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSession, unauthorizedResponse, verifyCsrf } from '@/lib/auth/session';
import { requiredPhoneSchema, safeText } from '@/lib/validation/common';

const createCustomerSchema = z.object({
  name: safeText(80).refine((s) => s.length >= 1, 'Customer name is required'),
  phone: requiredPhoneSchema,
  notes: safeText(400).optional().default('')
});

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const duesOnly = searchParams.get('duesOnly') === 'true';

  const customers = await prisma.customer.findMany({
    where: {
      shopId: session.shopId,
      deletedAt: null,
      ...(q
        ? {
            OR: [{ name: { contains: q, mode: 'insensitive' } }, { phone: { contains: q } }]
          }
        : {})
    },
    orderBy: { updatedAt: 'desc' },
    take: 200,
    include: {
      orders: {
        where: { status: { not: 'cancelled' } },
        select: {
          id: true,
          billNumber: true,
          totalPaise: true,
          paidPaise: true,
          paymentStatus: true,
          businessDate: true,
          dueDate: true,
          status: true
        },
        orderBy: { createdAt: 'desc' }
      }
    }
  });

  const mapped = customers
    .map((c) => {
      const orderCount = c.orders.length;
      const totalSpentPaise = c.orders.reduce((s, o) => s + o.totalPaise, 0);
      const duesPaise = c.orders.reduce((s, o) => s + Math.max(0, o.totalPaise - o.paidPaise), 0);
      return {
        id: c.id,
        name: c.name,
        phone: c.phone ?? '',
        notes: c.notes,
        orderCount,
        totalSpentPaise,
        duesPaise,
        unpaidOrders: c.orders.filter((o) => o.paymentStatus !== 'paid')
      };
    })
    .filter((c) => (!duesOnly ? true : c.duesPaise > 0));

  return NextResponse.json({ customers: mapped });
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

  const parsed = createCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const customer = await prisma.customer.upsert({
    where: { shopId_phone: { shopId: session.shopId, phone: parsed.data.phone } },
    update: {
      name: parsed.data.name,
      notes: parsed.data.notes,
      deletedAt: null
    },
    create: {
      shopId: session.shopId,
      name: parsed.data.name,
      phone: parsed.data.phone,
      notes: parsed.data.notes
    }
  });

  return NextResponse.json({ customer }, { status: 201 });
}
