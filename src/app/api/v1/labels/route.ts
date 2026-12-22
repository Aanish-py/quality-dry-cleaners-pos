import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSession, unauthorizedResponse } from '@/lib/auth/session';
import { serializeLabelTask } from '@/lib/orders/serializer';

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  const { searchParams } = new URL(req.url);
  const filter = searchParams.get('filter') || 'all'; // untagged | tagged | all

  const tasks = await prisma.labelTask.findMany({
    where: {
      shopId: session.shopId,
      order: { status: { not: 'cancelled' } },
      ...(filter === 'untagged' ? { tagged: false } : filter === 'tagged' ? { tagged: true } : {})
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: { items: true }
  });

  return NextResponse.json({
    items: tasks.map(serializeLabelTask)
  });
}
