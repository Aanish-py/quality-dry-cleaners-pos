import { NextResponse } from 'next/server';
import { destroySessionCookie, getSession, verifyCsrf } from '@/lib/auth/session';

export async function POST() {
  const session = await getSession();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }

  await destroySessionCookie();
  return NextResponse.json({ ok: true });
}
