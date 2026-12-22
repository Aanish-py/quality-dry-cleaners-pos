import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { verifyPin } from '@/lib/auth/crypto';
import { checkRateLimit, resetRateLimit } from '@/lib/auth/rate-limit';
import {
  createSessionCookie,
  destroySessionCookie,
  getClientIp,
  getSession,
  unauthorizedResponse,
  verifyCsrf
} from '@/lib/auth/session';
import { pinSchema } from '@/lib/validation/common';

const pinSwitchSchema = z.object({
  pin: pinSchema
});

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

  const parsed = pinSwitchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid PIN format' },
      { status: 400 }
    );
  }

  const ip = await getClientIp();
  const limitKey = `pin:${session.shopId}:${ip}`;
  const limit = checkRateLimit(limitKey, 15, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many PIN attempts. Wait ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const candidates = await prisma.user.findMany({
    where: {
      shopId: session.shopId,
      isActive: true,
      pinHash: { not: null }
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      pinHash: true,
      shopId: true
    }
  });

  let matched: (typeof candidates)[number] | null = null;
  for (const user of candidates) {
    if (user.pinHash && (await verifyPin(parsed.data.pin, user.pinHash))) {
      matched = user;
      break;
    }
  }

  if (!matched) {
    return NextResponse.json({ error: 'Invalid staff PIN' }, { status: 401 });
  }

  resetRateLimit(limitKey);
  await destroySessionCookie();
  const csrfToken = await createSessionCookie(matched.id, matched.shopId);

  await prisma.auditLog.create({
    data: {
      shopId: matched.shopId,
      actorUserId: matched.id,
      entityType: 'auth',
      entityId: matched.id,
      action: 'pin_switch',
      diffJson: { previousUserId: session.userId, newUserId: matched.id, role: matched.role }
    }
  });

  return NextResponse.json({
    user: {
      id: matched.id,
      name: matched.name,
      email: matched.email,
      role: matched.role,
      shopId: matched.shopId,
      shopName: session.shopName
    },
    csrfToken
  });
}
