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

const patchServiceSchema = z.object({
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
  isHidden: z.boolean().optional(),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional()
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }
  if (!canManageCatalogAndPrices(session.role)) {
    return forbiddenResponse('Only Owner or Manager can manage services');
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = patchServiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const existing = await prisma.service.findFirst({ where: { id, shopId: session.shopId } });
  if (!existing) return NextResponse.json({ error: 'Service not found' }, { status: 404 });

  const service = await prisma.$transaction(async (tx) => {
    const updated = await tx.service.update({
      where: { id: existing.id },
      data: parsed.data
    });
    await tx.auditLog.create({
      data: {
        shopId: session.shopId,
        actorUserId: session.userId,
        entityType: 'service',
        entityId: updated.id,
        action: 'update',
        diffJson: parsed.data
      }
    });
    return updated;
  });

  return NextResponse.json({ service });
}
