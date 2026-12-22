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
import { DEFAULT_GARMENTS, DEFAULT_SERVICES } from '@/lib/catalog/defaults';

const updatePricesSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update'),
    updates: z
      .array(
        z.object({
          garmentId: z.string().min(1),
          serviceId: z.string().min(1),
          pricePaise: z.number().int().min(0).max(10_000_000)
        })
      )
      .min(1)
      .max(500)
  }),
  z.object({
    action: z.literal('reset_defaults')
  })
]);

export async function PUT(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }
  if (!canManageCatalogAndPrices(session.role)) {
    return forbiddenResponse('Only Owner or Manager can change prices');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = updatePricesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    if (parsed.data.action === 'update') {
      for (const u of parsed.data.updates) {
        await tx.price.upsert({
          where: { garmentId_serviceId: { garmentId: u.garmentId, serviceId: u.serviceId } },
          update: { pricePaise: u.pricePaise },
          create: {
            shopId: session.shopId,
            garmentId: u.garmentId,
            serviceId: u.serviceId,
            pricePaise: u.pricePaise
          }
        });
      }

      await tx.auditLog.create({
        data: {
          shopId: session.shopId,
          actorUserId: session.userId,
          entityType: 'price',
          entityId: session.shopId,
          action: 'update_prices',
          diffJson: { count: parsed.data.updates.length }
        }
      });
    } else {
      const [services, garments] = await Promise.all([
        tx.service.findMany({ where: { shopId: session.shopId } }),
        tx.garment.findMany({ where: { shopId: session.shopId } })
      ]);
      const svcByCode = new Map(services.map((s) => [s.code, s.id]));
      const garmentBySlug = new Map(garments.map((g) => [g.slug, g.id]));

      for (const dg of DEFAULT_GARMENTS) {
        const gId = garmentBySlug.get(dg.slug);
        if (!gId) continue;
        for (let i = 0; i < DEFAULT_SERVICES.length; i++) {
          const sId = svcByCode.get(DEFAULT_SERVICES[i]!.code);
          if (!sId) continue;
          await tx.price.upsert({
            where: { garmentId_serviceId: { garmentId: gId, serviceId: sId } },
            update: { pricePaise: dg.pricesRupees[i]! * 100 },
            create: {
              shopId: session.shopId,
              garmentId: gId,
              serviceId: sId,
              pricePaise: dg.pricesRupees[i]! * 100
            }
          });
        }
      }

      await tx.auditLog.create({
        data: {
          shopId: session.shopId,
          actorUserId: session.userId,
          entityType: 'price',
          entityId: session.shopId,
          action: 'reset_default_prices'
        }
      });
    }
  });

  const prices = await prisma.price.findMany({ where: { shopId: session.shopId } });
  return NextResponse.json({ prices });
}
