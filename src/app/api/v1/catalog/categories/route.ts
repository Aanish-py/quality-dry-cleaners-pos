import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  canManageCatalogAndPrices,
  forbiddenResponse,
  getSession,
  unauthorizedResponse,
  verifyCsrf
} from '@/lib/auth/session';
import { safeText } from '@/lib/validation/common';

const createCategorySchema = z.object({
  nameEn: safeText(60).refine((s) => s.length >= 1, 'English name required'),
  nameMr: safeText(60).optional(),
  nameHi: safeText(60).optional()
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }
  if (!canManageCatalogAndPrices(session.role)) {
    return forbiddenResponse('Only Owner or Manager can manage categories');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const slugBase =
    data.nameEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'cat';
  const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;

  const category = await prisma.$transaction(async (tx) => {
    const maxOrder = await tx.category.aggregate({
      where: { shopId: session.shopId },
      _max: { sortOrder: true }
    });
    const created = await tx.category.create({
      data: {
        shopId: session.shopId,
        slug,
        nameEn: data.nameEn,
        nameMr: data.nameMr?.trim() || data.nameEn,
        nameHi: data.nameHi?.trim() || data.nameEn,
        sortOrder: (maxOrder._max.sortOrder ?? -1) + 1
      }
    });
    await tx.auditLog.create({
      data: {
        shopId: session.shopId,
        actorUserId: session.userId,
        entityType: 'category',
        entityId: created.id,
        action: 'create',
        diffJson: { nameEn: created.nameEn }
      }
    });
    return created;
  });

  return NextResponse.json({ category }, { status: 201 });
}
