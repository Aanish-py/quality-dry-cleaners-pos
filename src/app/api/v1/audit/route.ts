import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  canViewReports,
  forbiddenResponse,
  getSession,
  unauthorizedResponse
} from '@/lib/auth/session';
import { formatIstDateTime } from '@/lib/dates';

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!canViewReports(session.role)) {
    return forbiddenResponse('Only Owner or Manager can view audit logs');
  }

  const { searchParams } = new URL(req.url);
  const entityType = (searchParams.get('entityType') || '').trim();
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 30)));

  const where = {
    shopId: session.shopId,
    ...(entityType ? { entityType } : {})
  };

  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        actor: { select: { name: true, role: true } }
      }
    })
  ]);

  return NextResponse.json({
    items: rows.map((r) => ({
      id: r.id,
      entityType: r.entityType,
      entityId: r.entityId,
      action: r.action,
      reason: r.reason,
      diffJson: r.diffJson,
      actorName: r.actor?.name ?? 'System',
      actorRole: r.actor?.role ?? 'system',
      createdAtUtc: r.createdAt.toISOString(),
      createdAtIst: formatIstDateTime(r.createdAt)
    })),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit))
  });
}
