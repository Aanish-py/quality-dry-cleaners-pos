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

const patchGarmentSchema = z.object({
  categoryId: z.string().min(1).optional(),
  iconKey: safeText(24).optional(),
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
    return forbiddenResponse('Only Owner or Manager can manage garments');
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = patchGarmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const existing = await prisma.garment.findFirst({ where: { id, shopId: session.shopId } });
  if (!existing) return NextResponse.json({ error: 'Garment not found' }, { status: 404 });

  if (parsed.data.categoryId) {
    const cat = await prisma.category.findFirst({
      where: { id: parsed.data.categoryId, shopId: session.shopId }
    });
    if (!cat) return NextResponse.json({ error: 'Category not found' }, { status: 404 });
  }

  const garment = await prisma.$transaction(async (tx) => {
    const updated = await tx.garment.update({
      where: { id: existing.id },
      data: parsed.data
    });
    await tx.auditLog.create({
      data: {
        shopId: session.shopId,
        actorUserId: session.userId,
        entityType: 'garment',
        entityId: updated.id,
        action: 'update',
        diffJson: parsed.data
      }
    });
    return updated;
  });

  return NextResponse.json({ garment });
}
