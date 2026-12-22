import { PrismaClient } from '@prisma/client';
import { hashPassword, hashPin } from '../src/lib/auth/crypto';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_GARMENTS,
  DEFAULT_SERVICES,
  DEFAULT_SHOP_SETTINGS
} from '../src/lib/catalog/defaults';
import { addDaysIst, todayIstIso } from '../src/lib/dates';

const prisma = new PrismaClient();

async function main() {
  const shop = await prisma.shop.upsert({
    where: { slug: 'quality-dry-cleaners-sangli' },
    update: {},
    create: {
      slug: 'quality-dry-cleaners-sangli',
      name: 'Quality Dry Cleaners',
      phone: '9822000000',
      address: 'Sangli, Maharashtra',
      gstin: ''
    }
  });

  // Seed demo Owner, Manager, and Staff accounts (and upgrade legacy bcrypt demo hashes to PBKDF2)
  const demoUsers = [
    {
      email: 'owner@qualitydrycleaners.in',
      name: 'Rajesh Kulkarni (Owner)',
      role: 'owner' as const,
      passwordHash: await hashPassword('Owner@1234'),
      pinHash: await hashPin('1111')
    },
    {
      email: 'manager@qualitydrycleaners.in',
      name: 'Priya Joshi (Manager)',
      role: 'manager' as const,
      passwordHash: await hashPassword('Manager@1234'),
      pinHash: await hashPin('3333')
    },
    {
      email: 'staff@qualitydrycleaners.in',
      name: 'Counter Staff',
      role: 'staff' as const,
      passwordHash: await hashPassword('Staff@1234'),
      pinHash: await hashPin('2222')
    }
  ];

  let owner: { id: string } | null = null;
  for (const u of demoUsers) {
    const existing = await prisma.user.findUnique({
      where: { shopId_email: { shopId: shop.id, email: u.email } }
    });
    const record = existing
      ? !existing.passwordHash.startsWith('pbkdf2_sha256$')
        ? await prisma.user.update({
            where: { id: existing.id },
            data: { passwordHash: u.passwordHash, pinHash: u.pinHash }
          })
        : existing
      : await prisma.user.create({
          data: {
            shopId: shop.id,
            name: u.name,
            email: u.email,
            passwordHash: u.passwordHash,
            pinHash: u.pinHash,
            role: u.role
          }
        });
    if (u.role === 'owner') owner = record;
  }
  if (!owner) throw new Error('Owner seed failed');

  // Services
  const serviceMap = new Map<string, string>();
  for (let i = 0; i < DEFAULT_SERVICES.length; i++) {
    const s = DEFAULT_SERVICES[i]!;
    const row = await prisma.service.upsert({
      where: { shopId_code: { shopId: shop.id, code: s.code } },
      update: {},
      create: {
        shopId: shop.id,
        code: s.code,
        iconKey: s.iconKey,
        colorHex: s.colorHex,
        nameEn: s.nameEn,
        nameMr: s.nameMr,
        nameHi: s.nameHi,
        sortOrder: i,
        isLabelDefault: s.isLabelDefault
      }
    });
    serviceMap.set(s.code, row.id);
  }

  // Categories
  const categoryMap = new Map<string, string>();
  for (let i = 0; i < DEFAULT_CATEGORIES.length; i++) {
    const c = DEFAULT_CATEGORIES[i]!;
    const row = await prisma.category.upsert({
      where: { shopId_slug: { shopId: shop.id, slug: c.slug } },
      update: {},
      create: {
        shopId: shop.id,
        slug: c.slug,
        nameEn: c.nameEn,
        nameMr: c.nameMr,
        nameHi: c.nameHi,
        sortOrder: i
      }
    });
    categoryMap.set(c.slug, row.id);
  }

  // 26 Garments x 6 Services = 156 prices
  const garmentMap = new Map<string, string>();
  for (let i = 0; i < DEFAULT_GARMENTS.length; i++) {
    const g = DEFAULT_GARMENTS[i]!;
    const categoryId = categoryMap.get(g.categorySlug)!;
    const garment = await prisma.garment.upsert({
      where: { shopId_slug: { shopId: shop.id, slug: g.slug } },
      update: {},
      create: {
        shopId: shop.id,
        categoryId,
        slug: g.slug,
        iconKey: g.iconKey,
        nameEn: g.nameEn,
        nameMr: g.nameMr,
        nameHi: g.nameHi,
        sortOrder: i
      }
    });
    garmentMap.set(g.slug, garment.id);

    for (let sIdx = 0; sIdx < DEFAULT_SERVICES.length; sIdx++) {
      const svcCode = DEFAULT_SERVICES[sIdx]!.code;
      const serviceId = serviceMap.get(svcCode)!;
      const pricePaise = g.pricesRupees[sIdx]! * 100;
      await prisma.price.upsert({
        where: { garmentId_serviceId: { garmentId: garment.id, serviceId } },
        update: {},
        create: {
          shopId: shop.id,
          garmentId: garment.id,
          serviceId,
          pricePaise
        }
      });
    }
  }

  // Bill Counter (starts at 1048 after prototype orders 1044..1047)
  await prisma.billCounter.upsert({
    where: { shopId_scope: { shopId: shop.id, scope: 'default' } },
    update: {},
    create: {
      shopId: shop.id,
      scope: 'default',
      nextValue: 1048,
      prefix: '',
      resetPolicy: 'none'
    }
  });

  // Shop settings
  const labelServiceIds = DEFAULT_SERVICES.filter((s) => s.isLabelDefault).map((s) =>
    serviceMap.get(s.code)!
  );
  await prisma.setting.upsert({
    where: { shopId_key: { shopId: shop.id, key: 'pos_config' } },
    update: {},
    create: {
      shopId: shop.id,
      key: 'pos_config',
      valueJson: {
        ...DEFAULT_SHOP_SETTINGS,
        labelServiceIds
      }
    }
  });

  // Seed prototype orders 1044-1047 if no orders exist yet
  const existingOrders = await prisma.order.count({ where: { shopId: shop.id } });
  if (existingOrders === 0) {
    const today = todayIstIso();
    const shopSnap = {
      name: shop.name,
      phone: shop.phone,
      address: shop.address,
      gstin: shop.gstin,
      footer: DEFAULT_SHOP_SETTINGS.footer
    };

    const seedSamples = [
      {
        billNumber: '1047',
        billSeq: 1047,
        customerName: 'Meera Patil',
        customerPhone: '9822011223',
        dueDate: addDaysIst(1),
        businessDate: today,
        status: 'received' as const,
        paid: null as null | 'Cash',
        tagged: false,
        lines: [
          {
            slug: 'saree',
            code: 'DC',
            name: 'Saree',
            svcName: 'Dry cleaning',
            qty: 2,
            rate: 25000
          },
          {
            slug: 'blazer',
            code: 'DC',
            name: 'Blazer',
            svcName: 'Dry cleaning',
            qty: 1,
            rate: 25000
          },
          { slug: 'saree', code: 'RP', name: 'Saree', svcName: 'Roll press', qty: 1, rate: 10000 }
        ]
      },
      {
        billNumber: '1046',
        billSeq: 1046,
        customerName: 'Rohan Deshmukh',
        customerPhone: '9765432109',
        dueDate: addDaysIst(2),
        businessDate: today,
        status: 'received' as const,
        paid: null as null | 'Cash',
        tagged: false,
        lines: [
          { slug: 'saree', code: 'RP', name: 'Saree', svcName: 'Roll press', qty: 6, rate: 10000 },
          {
            slug: 'dupatta',
            code: 'RP',
            name: 'Dupatta',
            svcName: 'Roll press',
            qty: 6,
            rate: 3500
          }
        ]
      },
      {
        billNumber: '1045',
        billSeq: 1045,
        customerName: 'Sneha Kulkarni',
        customerPhone: '9890123456',
        dueDate: today,
        businessDate: addDaysIst(-1),
        status: 'delivered' as const,
        paid: 'Cash' as const,
        tagged: true,
        lines: [
          {
            slug: 'blanket',
            code: 'DC',
            name: 'Blanket',
            svcName: 'Dry cleaning',
            qty: 2,
            rate: 25000
          }
        ]
      },
      {
        billNumber: '1044',
        billSeq: 1044,
        customerName: 'Amit Joshi',
        customerPhone: '9823456789',
        dueDate: addDaysIst(-1),
        businessDate: addDaysIst(-2),
        status: 'delivered' as const,
        paid: 'Cash' as const,
        tagged: false,
        skipLabel: true,
        lines: [
          { slug: 'shirt', code: 'DC', name: 'Shirt', svcName: 'Dry cleaning', qty: 2, rate: 9000 },
          {
            slug: 'trousers',
            code: 'DC',
            name: 'Trousers',
            svcName: 'Dry cleaning',
            qty: 2,
            rate: 9000
          }
        ]
      }
    ];

    for (const s of seedSamples) {
      const customer = await prisma.customer.upsert({
        where: { shopId_phone: { shopId: shop.id, phone: s.customerPhone } },
        update: {},
        create: {
          shopId: shop.id,
          name: s.customerName,
          phone: s.customerPhone
        }
      });

      const totalPaise = s.lines.reduce((acc, l) => acc + l.qty * l.rate, 0);
      const paidPaise = s.paid ? totalPaise : 0;

      const order = await prisma.order.create({
        data: {
          shopId: shop.id,
          customerId: customer.id,
          billNumber: s.billNumber,
          billSeq: s.billSeq,
          customerNameSnap: s.customerName,
          customerPhoneSnap: s.customerPhone,
          shopSnapJson: shopSnap,
          status: s.status,
          dueDate: s.dueDate,
          businessDate: s.businessDate,
          subtotalPaise: totalPaise,
          totalPaise,
          paidPaise,
          paymentStatus: s.paid ? 'paid' : 'unpaid',
          deliveredAt: s.status === 'delivered' ? new Date() : null,
          createdById: owner.id
        }
      });

      const createdLines = [];
      for (const l of s.lines) {
        const line = await prisma.orderLine.create({
          data: {
            shopId: shop.id,
            orderId: order.id,
            garmentId: garmentMap.get(l.slug) ?? null,
            serviceId: serviceMap.get(l.code) ?? null,
            garmentNameSnap: l.name,
            serviceNameSnap: l.svcName,
            serviceCodeSnap: l.code,
            qty: l.qty,
            ratePaise: l.rate,
            lineTotalPaise: l.qty * l.rate
          }
        });
        createdLines.push(line);
      }

      if (s.paid) {
        await prisma.payment.create({
          data: {
            shopId: shop.id,
            orderId: order.id,
            mode: s.paid,
            amountPaise: totalPaise,
            receivedById: owner.id
          }
        });
      }

      if (!s.skipLabel) {
        const labelTask = await prisma.labelTask.create({
          data: {
            shopId: shop.id,
            orderId: order.id,
            billNumber: s.billNumber,
            customerName: s.customerName,
            tagged: s.tagged,
            taggedAt: s.tagged ? new Date() : null,
            taggedById: s.tagged ? owner.id : null
          }
        });

        for (const cl of createdLines) {
          await prisma.labelItem.create({
            data: {
              shopId: shop.id,
              labelTaskId: labelTask.id,
              orderLineId: cl.id,
              serviceId: cl.serviceId,
              itemName: cl.garmentNameSnap,
              serviceCode: cl.serviceCodeSnap,
              qty: cl.qty,
              checked: s.tagged,
              checkedAt: s.tagged ? new Date() : null
            }
          });
        }
      }
    }
  }

  console.log(
    `Seeded shop "${shop.name}" (${shop.id}) with 26 garments, 6 services, and demo accounts.`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
