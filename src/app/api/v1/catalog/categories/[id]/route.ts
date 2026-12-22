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

const patchCategorySchema = z.object({
  nameEn: safeText(60)
    .refine((s) => s.length >= 1)
    .optional(),
  nameMr: safeText(60)
    .refine((s) => s.length >= 1)
    .optional(),
  nameHi: safeText(60)
    .refine((s) => s.length >= 1)
    .optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  isHidden: z.boolean().optional()
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }
  if (!canManageCatalogAndPrices(session.role)) {
    return forbiddenResponse('Only Owner or Manager can manage categories');
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = patchCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const existing = await prisma.category.findFirst({ where: { id, shopId: session.shopId } });
  if (!existing) return NextResponse.json({ error: 'Category not found' }, { status: 404 });

  const category = await prisma.$transaction(async (tx) => {
    const updated = await tx.category.update({
      where: { id: existing.id },
      data: parsed.data
    });
    await tx.auditLog.create({
      data: {
        shopId: session.shopId,
        actorUserId: session.userId,
        entityType: 'category',
        entityId: updated.id,
        action: 'update',
        diffJson: parsed.data
      }
    });
    return updated;
  });

  return NextResponse.json({ category });
}
