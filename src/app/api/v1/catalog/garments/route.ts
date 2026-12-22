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

const createGarmentSchema = z.object({
  categoryId: z.string().min(1),
  nameEn: safeText(60).refine((s) => s.length >= 1, 'English name required'),
  nameMr: safeText(60).optional(),
  nameHi: safeText(60).optional(),
  iconKey: safeText(24).optional().default('shirt'),
  defaultPricePaise: z.number().int().min(0).max(10_000_000).optional().default(0)
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }
  if (!canManageCatalogAndPrices(session.role)) {
    return forbiddenResponse('Only Owner or Manager can manage garments');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createGarmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const cat = await prisma.category.findFirst({
    where: { id: data.categoryId, shopId: session.shopId }
  });
  if (!cat) {
    return NextResponse.json({ error: 'Category not found' }, { status: 404 });
  }

  const slugBase =
    data.nameEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'garment';
  const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;

  const result = await prisma.$transaction(async (tx) => {
    const maxOrder = await tx.garment.aggregate({
      where: { shopId: session.shopId },
      _max: { sortOrder: true }
    });
    const garment = await tx.garment.create({
      data: {
        shopId: session.shopId,
        categoryId: cat.id,
        slug,
        iconKey: data.iconKey,
        nameEn: data.nameEn,
        nameMr: data.nameMr?.trim() || data.nameEn,
        nameHi: data.nameHi?.trim() || data.nameEn,
        sortOrder: (maxOrder._max.sortOrder ?? -1) + 1
      }
    });

    const services = await tx.service.findMany({
      where: { shopId: session.shopId },
      select: { id: true }
    });
    const prices = [];
    for (const s of services) {
      const p = await tx.price.create({
        data: {
          shopId: session.shopId,
          garmentId: garment.id,
          serviceId: s.id,
          pricePaise: data.defaultPricePaise
        }
      });
      prices.push(p);
    }

    await tx.auditLog.create({
      data: {
        shopId: session.shopId,
        actorUserId: session.userId,
        entityType: 'garment',
        entityId: garment.id,
        action: 'create',
        diffJson: { nameEn: garment.nameEn, categoryId: cat.id }
      }
    });

    return { garment, prices };
  });

  return NextResponse.json(result, { status: 201 });
}
