import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { createOrderInTx } from '@/lib/orders/create-order';
import { hashPassword } from '@/lib/auth/crypto';

describe('DB & Order Domain Integration Tests', () => {
  let shopAId = '';
  let userAId = '';
  let serviceAId = '';
  let garmentAId = '';

  let shopBId = '';
  let userBId = '';
  let serviceBId = '';

  beforeAll(async () => {
    const pass = await hashPassword('Test@1234');

    const shopA = await prisma.shop.create({
      data: {
        name: 'Integration Shop A',
        slug: `int-shop-a-${Date.now()}`
      }
    });
    shopAId = shopA.id;

    const userA = await prisma.user.create({
      data: {
        shopId: shopAId,
        name: 'Tester A',
        email: `a-${Date.now()}@test.local`,
        passwordHash: pass,
        role: 'owner'
      }
    });
    userAId = userA.id;

    const svcA = await prisma.service.create({
      data: {
        shopId: shopAId,
        code: 'DC',
        nameEn: 'Dry cleaning',
        nameMr: 'ड्राय क्लीनिंग',
        nameHi: 'ड्राई क्लीनिंग'
      }
    });
    serviceAId = svcA.id;

    const catA = await prisma.category.create({
      data: {
        shopId: shopAId,
        slug: 'men',
        nameEn: 'Men',
        nameMr: 'पुरुष',
        nameHi: 'पुरुष'
      }
    });

    const gA = await prisma.garment.create({
      data: {
        shopId: shopAId,
        categoryId: catA.id,
        slug: 'shirt',
        nameEn: 'Shirt',
        nameMr: 'शर्ट',
        nameHi: 'शर्ट'
      }
    });
    garmentAId = gA.id;

    await prisma.price.create({
      data: {
        shopId: shopAId,
        garmentId: garmentAId,
        serviceId: serviceAId,
        pricePaise: 9000
      }
    });

    await prisma.billCounter.create({
      data: {
        shopId: shopAId,
        scope: 'default',
        nextValue: 5000,
        prefix: 'TST-',
        resetPolicy: 'none'
      }
    });

    await prisma.setting.create({
      data: {
        shopId: shopAId,
        key: 'pos_config',
        valueJson: {
          lang: 'en',
          expressPct: 50,
          gstOn: true,
          gstRatePct: 5,
          maxStaffDiscountPct: 10,
          maxStaffDiscountPaise: 10000,
          labelServiceIds: [serviceAId]
        }
      }
    });

    // Second shop for tenant isolation test
    const shopB = await prisma.shop.create({
      data: {
        name: 'Integration Shop B',
        slug: `int-shop-b-${Date.now()}`
      }
    });
    shopBId = shopB.id;

    const userB = await prisma.user.create({
      data: {
        shopId: shopBId,
        name: 'Tester B',
        email: `b-${Date.now()}@test.local`,
        passwordHash: pass,
        role: 'owner'
      }
    });
    userBId = userB.id;

    const svcB = await prisma.service.create({
      data: {
        shopId: shopBId,
        code: 'DC',
        nameEn: 'Dry cleaning',
        nameMr: 'ड्राय क्लीनिंग',
        nameHi: 'ड्राई क्लीनिंग'
      }
    });
    serviceBId = svcB.id;
  });

  afterAll(async () => {
    if (shopAId) await prisma.shop.delete({ where: { id: shopAId } });
    if (shopBId) await prisma.shop.delete({ where: { id: shopBId } });
    await prisma.$disconnect();
  });

  it('issues unique sequential bill numbers under concurrent bill creation', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        prisma.$transaction((tx) =>
          createOrderInTx(tx, {
            shopId: shopAId,
            actorUserId: userAId,
            actorRole: 'owner',
            input: {
              clientUuid: `conc-${Date.now()}-${idx}`,
              customerName: `Concurrent ${idx}`,
              customerPhone: '',
              dueDays: 2,
              express: false,
              discountPaise: 0,
              lines: [
                {
                  garmentId: garmentAId,
                  serviceId: serviceAId,
                  isCustom: false,
                  qty: 1,
                  ratePaise: 9000,
                  lineNote: ''
                }
              ]
            }
          })
        )
      )
    );

    const billNumbers = results.map((r) => r.order.billNumber);
    expect(new Set(billNumbers).size).toBe(5);
    expect(billNumbers.sort()).toEqual([
      'TST-5000',
      'TST-5001',
      'TST-5002',
      'TST-5003',
      'TST-5004'
    ]);
  });

  it('is idempotent on repeated clientUuid submissions', async () => {
    const clientUuid = `idem-${Date.now()}-xyz`;
    const first = await prisma.$transaction((tx) =>
      createOrderInTx(tx, {
        shopId: shopAId,
        actorUserId: userAId,
        actorRole: 'owner',
        input: {
          clientUuid,
          customerName: 'Idem Test',
          customerPhone: '9822011223',
          dueDays: 2,
          express: false,
          discountPaise: 0,
          lines: [
            {
              garmentId: garmentAId,
              serviceId: serviceAId,
              isCustom: false,
              qty: 2,
              ratePaise: 9000,
              lineNote: ''
            }
          ]
        }
      })
    );
    expect(first.idempotentHit).toBe(false);

    const second = await prisma.$transaction((tx) =>
      createOrderInTx(tx, {
        shopId: shopAId,
        actorUserId: userAId,
        actorRole: 'owner',
        input: {
          clientUuid,
          customerName: 'Idem Test',
          customerPhone: '9822011223',
          dueDays: 2,
          express: false,
          discountPaise: 0,
          lines: [
            {
              garmentId: garmentAId,
              serviceId: serviceAId,
              isCustom: false,
              qty: 2,
              ratePaise: 9000,
              lineNote: ''
            }
          ]
        }
      })
    );
    expect(second.idempotentHit).toBe(true);
    expect(second.order.id).toBe(first.order.id);
    expect(second.order.billNumber).toBe(first.order.billNumber);
  });

  it('enforces staff discount limit and preserves snapshot after catalog price change', async () => {
    await expect(
      prisma.$transaction((tx) =>
        createOrderInTx(tx, {
          shopId: shopAId,
          actorUserId: userAId,
          actorRole: 'staff',
          input: {
            customerName: 'Over Discount',
            customerPhone: '',
            dueDays: 2,
            express: false,
            discountPaise: 50000, // ₹500 > ₹100 / 10% cap
            lines: [
              {
                garmentId: garmentAId,
                serviceId: serviceAId,
                isCustom: false,
                qty: 1,
                ratePaise: 9000,
                lineNote: ''
              }
            ]
          }
        })
      )
    ).rejects.toThrow('DISCOUNT_LIMIT_EXCEEDED');

    const created = await prisma.$transaction((tx) =>
      createOrderInTx(tx, {
        shopId: shopAId,
        actorUserId: userAId,
        actorRole: 'owner',
        input: {
          customerName: 'Snapshot Check',
          customerPhone: '',
          dueDays: 2,
          express: false,
          discountPaise: 0,
          lines: [
            {
              garmentId: garmentAId,
              serviceId: serviceAId,
              isCustom: false,
              qty: 1,
              ratePaise: 9000,
              lineNote: ''
            }
          ]
        }
      })
    );

    // Mutate catalog price afterward
    await prisma.price.update({
      where: { garmentId_serviceId: { garmentId: garmentAId, serviceId: serviceAId } },
      data: { pricePaise: 15000 }
    });

    const persisted = await prisma.order.findUniqueOrThrow({
      where: { id: created.order.id },
      include: { lines: true }
    });
    expect(persisted.lines[0]?.ratePaise).toBe(9000);
    expect(persisted.subtotalPaise).toBe(9000);
  });

  it('scopes orders strictly by shopId across tenants', async () => {
    const shopBOrder = await prisma.$transaction((tx) =>
      createOrderInTx(tx, {
        shopId: shopBId,
        actorUserId: userBId,
        actorRole: 'owner',
        input: {
          customerName: 'Tenant B Customer',
          customerPhone: '',
          dueDays: 2,
          express: false,
          discountPaise: 0,
          lines: [
            {
              garmentId: null,
              serviceId: serviceBId,
              customName: 'Custom B',
              isCustom: true,
              qty: 1,
              ratePaise: 12000,
              lineNote: ''
            }
          ]
        }
      })
    );

    const leaked = await prisma.order.findFirst({
      where: { id: shopBOrder.order.id, shopId: shopAId }
    });
    expect(leaked).toBeNull();
  });
});
