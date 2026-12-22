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

const createServiceSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(4)
    .regex(/^[A-Z0-9]+$/, 'Code must be 2-4 alphanumeric chars'),
  nameEn: safeText(60).refine((s) => s.length >= 1, 'English name required'),
  nameMr: safeText(60).optional(),
  nameHi: safeText(60).optional(),
  iconKey: safeText(24).optional().default('hanger'),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional()
    .default('#0A7B83'),
  isLabelDefault: z.boolean().optional().default(false)
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }
  if (!canManageCatalogAndPrices(session.role)) {
    return forbiddenResponse('Only Owner or Manager can manage services');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createServiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  try {
    const service = await prisma.$transaction(async (tx) => {
      const maxOrder = await tx.service.aggregate({
        where: { shopId: session.shopId },
        _max: { sortOrder: true }
      });

      const created = await tx.service.create({
        data: {
          shopId: session.shopId,
          code: data.code,
          iconKey: data.iconKey,
          colorHex: data.colorHex,
          nameEn: data.nameEn,
          nameMr: data.nameMr?.trim() || data.nameEn,
          nameHi: data.nameHi?.trim() || data.nameEn,
          sortOrder: (maxOrder._max.sortOrder ?? -1) + 1,
          isLabelDefault: data.isLabelDefault
        }
      });

      // Initialize zero-price rows for existing garments so price matrix stays complete
      const garments = await tx.garment.findMany({
        where: { shopId: session.shopId },
        select: { id: true }
      });
      if (garments.length > 0) {
        await tx.price.createMany({
          data: garments.map((g) => ({
            shopId: session.shopId,
            garmentId: g.id,
            serviceId: created.id,
            pricePaise: 0
          })),
          skipDuplicates: true
        });
      }

      await tx.auditLog.create({
        data: {
          shopId: session.shopId,
          actorUserId: session.userId,
          entityType: 'service',
          entityId: created.id,
          action: 'create',
          diffJson: { code: created.code, nameEn: created.nameEn }
        }
      });

      return created;
    });

    return NextResponse.json({ service }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Service code already exists' }, { status: 409 });
  }
}
