import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { verifyPassword } from '@/lib/auth/crypto';
import { checkRateLimit, resetRateLimit } from '@/lib/auth/rate-limit';
import { createSessionCookie, getClientIp, verifyCsrf } from '@/lib/auth/session';

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128)
});

export async function POST(req: Request) {
  if (!(await verifyCsrf())) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation error' },
      { status: 400 }
    );
  }

  const ip = await getClientIp();
  const limitKey = `login:${ip}:${parsed.data.email}`;
  const limit = checkRateLimit(limitKey, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Try again in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  let user;
  try {
    user = await prisma.user.findFirst({
      where: { email: parsed.data.email, isActive: true },
      include: { shop: { select: { id: true, name: true } } }
    });
  } catch (err) {
    console.error('Login DB query failed:', err);
    return NextResponse.json(
      { error: 'Database unavailable. Check Worker DATABASE_URL secret.' },
      { status: 503 }
    );
  }

  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  }

  resetRateLimit(limitKey);
  const csrfToken = await createSessionCookie(user.id, user.shopId);

  await prisma.auditLog.create({
    data: {
      shopId: user.shopId,
      actorUserId: user.id,
      entityType: 'auth',
      entityId: user.id,
      action: 'login',
      diffJson: { email: user.email, role: user.role }
    }
  });

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      shopId: user.shopId,
      shopName: user.shop.name
    },
    csrfToken
  });
}
