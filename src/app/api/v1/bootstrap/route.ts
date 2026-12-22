import { NextResponse } from 'next/server';
import { getSession, unauthorizedResponse } from '@/lib/auth/session';
import { loadShopBootstrap } from '@/lib/bootstrap';

export async function GET() {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  const payload = await loadShopBootstrap(session);
  if (!payload) {
    return NextResponse.json({ error: 'Shop not found' }, { status: 404 });
  }

  return NextResponse.json(payload);
}
