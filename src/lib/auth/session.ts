import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import type { UserRole } from '@prisma/client';
import { prisma } from '@/lib/db';
import { deriveCsrfToken, generateSessionToken, hashSessionToken } from './crypto';

export const SESSION_COOKIE_NAME = 'qdc_session';
const SESSION_TTL_DAYS = 14;

export interface AuthenticatedSession {
  sessionId: string;
  userId: string;
  shopId: string;
  role: UserRole;
  userName: string;
  userEmail: string;
  shopName: string;
  csrfToken: string;
}

export async function createSessionCookie(userId: string, shopId: string): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      userId,
      shopId,
      tokenHash,
      expiresAt
    }
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt
  });

  return deriveCsrfToken(rawToken);
}

export async function destroySessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSession(): Promise<AuthenticatedSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: { id: true, name: true, email: true, role: true, isActive: true }
      },
      shop: {
        select: { id: true, name: true }
      }
    }
  });

  if (!session || !session.user.isActive || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.deleteMany({ where: { id: session.id } });
    }
    return null;
  }

  return {
    sessionId: session.id,
    userId: session.user.id,
    shopId: session.shop.id,
    role: session.user.role,
    userName: session.user.name,
    userEmail: session.user.email,
    shopName: session.shop.name,
    csrfToken: deriveCsrfToken(rawToken)
  };
}

/**
 * Validates same-origin CSRF protection for state-changing requests.
 * Accepts matching Origin/Referer host or valid X-CSRF-Token header.
 */
export async function verifyCsrf(session?: AuthenticatedSession | null): Promise<boolean> {
  const hdrs = await headers();
  const origin = hdrs.get('origin');
  const host = hdrs.get('host');

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) return false;
    } catch {
      return false;
    }
  }

  if (session) {
    const csrfHeader = hdrs.get('x-csrf-token');
    if (csrfHeader && csrfHeader !== session.csrfToken) {
      return false;
    }
  }

  return true;
}

export function canManageCatalogAndPrices(role: UserRole): boolean {
  return role === 'owner' || role === 'manager';
}

export function canCancelOrder(role: UserRole): boolean {
  return role === 'owner' || role === 'manager';
}

export function canViewReports(role: UserRole): boolean {
  return role === 'owner' || role === 'manager';
}

export function canExportOrRestoreData(role: UserRole): boolean {
  return role === 'owner' || role === 'manager';
}

export function unauthorizedResponse(message = 'Unauthorized') {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbiddenResponse(message = 'Forbidden: insufficient permissions') {
  return NextResponse.json({ error: message }, { status: 403 });
}

export async function getClientIp(): Promise<string> {
  const hdrs = await headers();
  const forwarded = hdrs.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return hdrs.get('x-real-ip') || 'local';
}
