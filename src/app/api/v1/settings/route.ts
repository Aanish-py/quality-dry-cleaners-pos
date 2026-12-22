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
import { parsePosConfig } from '@/lib/orders/serializer';
import { gstinSchema, optionalPhoneSchema, safeText } from '@/lib/validation/common';

const updateSettingsSchema = z.object({
  lang: z.enum(['en', 'mr', 'hi']).optional(),
  shopName: safeText(100).optional(),
  shopPhone: optionalPhoneSchema.optional(),
  shopAddress: safeText(200).optional(),
  gstin: gstinSchema.optional(),
  footer: safeText(400).optional(),
  waTpl: safeText(500).optional(),
  defaultDueDays: z.number().int().min(1).max(7).optional(),
  expressPct: z.number().int().min(0).max(100).optional(),
  gstOn: z.boolean().optional(),
  gstRatePct: z.number().int().min(0).max(100).optional(),
  unclaimedReminderDays: z.number().int().min(1).max(90).optional(),
  maxStaffDiscountPct: z.number().int().min(0).max(100).optional(),
  maxStaffDiscountPaise: z.number().int().min(0).max(1_000_000).optional(),
  labelServiceIds: z.array(z.string().min(1)).optional(),
  nextToken: z.number().int().min(1).max(1_000_000_000).optional(),
  billPrefix: z
    .string()
    .trim()
    .toUpperCase()
    .max(8)
    .regex(/^[A-Z0-9-]*$/, 'Prefix may only contain A-Z, 0-9, or -')
    .optional(),
  resetPolicy: z.enum(['none', 'yearly_fy', 'yearly_cal']).optional()
});

export async function PUT(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation error' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const nonLangKeys = Object.keys(data).filter(
    (k) => k !== 'lang' && data[k as keyof typeof data] !== undefined
  );

  // Staff can switch UI language, but only Owner/Manager can change shop/billing settings
  if (nonLangKeys.length > 0 && !canManageCatalogAndPrices(session.role)) {
    return forbiddenResponse('Only Owner or Manager can change shop or billing settings');
  }

  const result = await prisma.$transaction(async (tx) => {
    const existingSetting = await tx.setting.findUnique({
      where: { shopId_key: { shopId: session.shopId, key: 'pos_config' } }
    });
    const currentConfig = parsePosConfig(existingSetting?.valueJson);

    const nextConfig = {
      ...currentConfig,
      ...(data.lang !== undefined ? { lang: data.lang } : {}),
      ...(data.footer !== undefined ? { footer: data.footer } : {}),
      ...(data.waTpl !== undefined ? { waTpl: data.waTpl } : {}),
      ...(data.defaultDueDays !== undefined ? { defaultDueDays: data.defaultDueDays } : {}),
      ...(data.expressPct !== undefined ? { expressPct: data.expressPct } : {}),
      ...(data.gstOn !== undefined ? { gstOn: data.gstOn } : {}),
      ...(data.gstRatePct !== undefined ? { gstRatePct: data.gstRatePct } : {}),
      ...(data.unclaimedReminderDays !== undefined
        ? { unclaimedReminderDays: data.unclaimedReminderDays }
        : {}),
      ...(data.maxStaffDiscountPct !== undefined
        ? { maxStaffDiscountPct: data.maxStaffDiscountPct }
        : {}),
      ...(data.maxStaffDiscountPaise !== undefined
        ? { maxStaffDiscountPaise: data.maxStaffDiscountPaise }
        : {}),
      ...(data.labelServiceIds !== undefined ? { labelServiceIds: data.labelServiceIds } : {})
    };

    await tx.setting.upsert({
      where: { shopId_key: { shopId: session.shopId, key: 'pos_config' } },
      update: { valueJson: nextConfig },
      create: { shopId: session.shopId, key: 'pos_config', valueJson: nextConfig }
    });

    const shop = await tx.shop.update({
      where: { id: session.shopId },
      data: {
        ...(data.shopName !== undefined && data.shopName.trim()
          ? { name: data.shopName.trim() }
          : {}),
        ...(data.shopPhone !== undefined ? { phone: data.shopPhone } : {}),
        ...(data.shopAddress !== undefined ? { address: data.shopAddress } : {}),
        ...(data.gstin !== undefined ? { gstin: data.gstin } : {})
      }
    });

    let counter = await tx.billCounter.findUnique({
      where: { shopId_scope: { shopId: session.shopId, scope: 'default' } }
    });

    if (
      data.nextToken !== undefined ||
      data.billPrefix !== undefined ||
      data.resetPolicy !== undefined
    ) {
      counter = await tx.billCounter.upsert({
        where: { shopId_scope: { shopId: session.shopId, scope: 'default' } },
        update: {
          ...(data.nextToken !== undefined ? { nextValue: data.nextToken } : {}),
          ...(data.billPrefix !== undefined ? { prefix: data.billPrefix } : {}),
          ...(data.resetPolicy !== undefined ? { resetPolicy: data.resetPolicy } : {})
        },
        create: {
          shopId: session.shopId,
          scope: 'default',
          nextValue: data.nextToken ?? 1001,
          prefix: data.billPrefix ?? '',
          resetPolicy: data.resetPolicy ?? 'none'
        }
      });
    }

    if (nonLangKeys.length > 0) {
      await tx.auditLog.create({
        data: {
          shopId: session.shopId,
          actorUserId: session.userId,
          entityType: 'settings',
          entityId: session.shopId,
          action: 'update_settings',
          diffJson: { keys: nonLangKeys }
        }
      });
    }

    return {
      shop: {
        id: shop.id,
        name: shop.name,
        phone: shop.phone,
        address: shop.address,
        gstin: shop.gstin
      },
      config: nextConfig,
      counter: counter
        ? {
            nextValue: counter.nextValue,
            prefix: counter.prefix,
            resetPolicy: counter.resetPolicy
          }
        : { nextValue: 1001, prefix: '', resetPolicy: 'none' }
    };
  });

  return NextResponse.json(result);
}
