import { NextResponse } from 'next/server';
import { getSession, unauthorizedResponse } from '@/lib/auth/session';

export async function GET() {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  return NextResponse.json({
    user: {
      id: session.userId,
      name: session.userName,
      email: session.userEmail,
      role: session.role,
      shopId: session.shopId,
      shopName: session.shopName
    },
    csrfToken: session.csrfToken
  });
}
