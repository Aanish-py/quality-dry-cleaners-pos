import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { PrismaClient } from '@prisma/client';
import { hashPassword, hashPin } from '../src/lib/auth/crypto';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_GARMENTS,
  DEFAULT_SERVICES,
  DEFAULT_SHOP_SETTINGS
} from '../src/lib/catalog/defaults';

try {
  process.loadEnvFile('.env');
} catch {
  // Rely on existing environment variables if .env is absent
}

const prisma = new PrismaClient();

function slugify(value: string): string {
  const s = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || `shop-${Date.now()}`;
}

async function promptText(
  rl: ReturnType<typeof createInterface>,
  label: string,
  defaultVal?: string
): Promise<string> {
  const suffix = defaultVal !== undefined ? ` [${defaultVal}]` : '';
  const ans = (await rl.question(`${label}${suffix}: `)).trim();
  return ans || defaultVal || '';
}

async function promptRequired(
  rl: ReturnType<typeof createInterface>,
  label: string,
  validate: (v: string) => string | null,
  defaultVal?: string
): Promise<string> {
  while (true) {
    const val = await promptText(rl, label, defaultVal);
    const err = validate(val);
    if (!err) return val;
    console.log(`  ! ${err}`);
  }
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Check your .env file.');
  }

  const existingShops = await prisma.shop.count();
  if (existingShops > 0) {
    throw new Error(
      'Database already has a shop configured. Wipe it first if you want a clean reset.'
    );
  }

  const rl = createInterface({ input, output });
  try {
    console.log('\n=== Quality Dry Cleaners POS — Clean Shop Setup ===\n');

    const shopName = await promptRequired(
      rl,
      'Shop name',
      (v) => (v.length >= 2 ? null : 'Shop name is required'),
      'Quality Dry Cleaners'
    );
    const shopPhone = await promptText(rl, 'Shop phone (optional)', '');
    const shopAddress = await promptText(rl, 'Shop address (optional)', 'Sangli, Maharashtra');
    const gstin = (await promptText(rl, 'GSTIN (optional, press Enter to skip)', '')).toUpperCase();
    const startBillStr = await promptRequired(
      rl,
      'Starting bill number',
      (v) =>
        /^\d+$/.test(v) && Number(v) >= 1 ? null : 'Enter a positive integer (e.g. 1 or 1001)',
      '1001'
    );
    const startBill = Number(startBillStr);

    console.log('\n--- Create Owner Account ---');
    const ownerName = await promptRequired(
      rl,
      'Owner name',
      (v) => (v.length >= 2 ? null : 'Owner name is required'),
      'Owner'
    );
    const ownerEmail = (
      await promptRequired(rl, 'Owner email', (v) =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : 'Enter a valid email address'
      )
    ).toLowerCase();
    const ownerPassword = await promptRequired(rl, 'Owner password (min 6 chars)', (v) =>
      v.length >= 6 ? null : 'Password must be at least 6 characters'
    );
    const ownerPin = await promptRequired(rl, 'Owner counter PIN (4-6 digits)', (v) =>
      /^\d{4,6}$/.test(v) ? null : 'PIN must be 4 to 6 digits'
    );

    const addStaffAns = (await promptText(rl, '\nAdd a Staff login too? (y/N)', 'n')).toLowerCase();
    let staffInput: {
      name: string;
      email: string;
      password: string;
      pin: string;
    } | null = null;

    if (addStaffAns === 'y' || addStaffAns === 'yes') {
      const staffName = await promptRequired(
        rl,
        'Staff name',
        (v) => (v.length >= 2 ? null : 'Staff name is required'),
        'Counter Staff'
      );
      const staffEmail = (
        await promptRequired(rl, 'Staff email', (v) =>
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.toLowerCase() !== ownerEmail
            ? null
            : 'Enter a valid email different from Owner'
        )
      ).toLowerCase();
      const staffPassword = await promptRequired(rl, 'Staff password (min 6 chars)', (v) =>
        v.length >= 6 ? null : 'Password must be at least 6 characters'
      );
      const staffPin = await promptRequired(rl, 'Staff counter PIN (4-6 digits)', (v) =>
        /^\d{4,6}$/.test(v) && v !== ownerPin
          ? null
          : 'PIN must be 4-6 digits and different from Owner PIN'
      );
      staffInput = { name: staffName, email: staffEmail, password: staffPassword, pin: staffPin };
    }

    const loadCatalogAns = (
      await promptText(rl, '\nLoad default 26 garments & 6 services catalog? (Y/n)', 'y')
    ).toLowerCase();
    const loadCatalog = loadCatalogAns !== 'n' && loadCatalogAns !== 'no';

    console.log('\nCreating shop in Neon...');

    const ownerPasswordHash = await hashPassword(ownerPassword);
    const ownerPinHash = await hashPin(ownerPin);
    const staffPasswordHash = staffInput ? await hashPassword(staffInput.password) : null;
    const staffPinHash = staffInput ? await hashPin(staffInput.pin) : null;

    const shop = await prisma.shop.create({
      data: {
        name: shopName,
        phone: shopPhone,
        address: shopAddress,
        gstin,
        slug: slugify(shopName)
      }
    });

    await prisma.user.create({
      data: {
        shopId: shop.id,
        name: ownerName,
        email: ownerEmail,
        passwordHash: ownerPasswordHash,
        pinHash: ownerPinHash,
        role: 'owner'
      }
    });

    if (staffInput && staffPasswordHash && staffPinHash) {
      await prisma.user.create({
        data: {
          shopId: shop.id,
          name: staffInput.name,
          email: staffInput.email,
          passwordHash: staffPasswordHash,
          pinHash: staffPinHash,
          role: 'staff'
        }
      });
    }

    await prisma.billCounter.create({
      data: {
        shopId: shop.id,
        scope: 'default',
        nextValue: startBill,
        prefix: '',
        resetPolicy: 'none'
      }
    });

    let labelServiceIds: string[] = [];
    if (loadCatalog) {
      await prisma.service.createMany({
        data: DEFAULT_SERVICES.map((s, idx) => ({
          shopId: shop.id,
          code: s.code,
          iconKey: s.iconKey,
          colorHex: s.colorHex,
          nameEn: s.nameEn,
          nameMr: s.nameMr,
          nameHi: s.nameHi,
          sortOrder: idx,
          isLabelDefault: s.isLabelDefault
        }))
      });
      await prisma.category.createMany({
        data: DEFAULT_CATEGORIES.map((c, idx) => ({
          shopId: shop.id,
          slug: c.slug,
          nameEn: c.nameEn,
          nameMr: c.nameMr,
          nameHi: c.nameHi,
          sortOrder: idx
        }))
      });

      const services = await prisma.service.findMany({ where: { shopId: shop.id } });
      const categories = await prisma.category.findMany({ where: { shopId: shop.id } });
      const svcByCode = new Map(services.map((s) => [s.code, s]));
      const catBySlug = new Map(categories.map((c) => [c.slug, c]));

      await prisma.garment.createMany({
        data: DEFAULT_GARMENTS.map((g, idx) => ({
          shopId: shop.id,
          categoryId: catBySlug.get(g.categorySlug)!.id,
          slug: g.slug,
          iconKey: g.iconKey,
          nameEn: g.nameEn,
          nameMr: g.nameMr,
          nameHi: g.nameHi,
          sortOrder: idx
        }))
      });

      const garments = await prisma.garment.findMany({ where: { shopId: shop.id } });
      const garmentBySlug = new Map(garments.map((g) => [g.slug, g]));

      const priceRows: Array<{
        shopId: string;
        garmentId: string;
        serviceId: string;
        pricePaise: number;
      }> = [];
      for (const g of DEFAULT_GARMENTS) {
        const gRow = garmentBySlug.get(g.slug)!;
        for (let sIdx = 0; sIdx < DEFAULT_SERVICES.length; sIdx++) {
          const sDef = DEFAULT_SERVICES[sIdx]!;
          const sRow = svcByCode.get(sDef.code)!;
          priceRows.push({
            shopId: shop.id,
            garmentId: gRow.id,
            serviceId: sRow.id,
            pricePaise: g.pricesRupees[sIdx]! * 100
          });
        }
      }
      await prisma.price.createMany({ data: priceRows });

      labelServiceIds = DEFAULT_SERVICES.filter((s) => s.isLabelDefault).map(
        (s) => svcByCode.get(s.code)!.id
      );
    }

    await prisma.setting.create({
      data: {
        shopId: shop.id,
        key: 'pos_config',
        valueJson: {
          ...DEFAULT_SHOP_SETTINGS,
          labelServiceIds
        }
      }
    });

    console.log('\nSetup complete!');
    console.log(`  Shop:   ${shop.name}`);
    console.log(`  Owner:  ${ownerEmail}`);
    if (staffInput) console.log(`  Staff:  ${staffInput.email}`);
    console.log(`  Orders: 0 (clean slate, next bill: ${startBill})\n`);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch(async (err) => {
  console.error('\nSetup failed:', err instanceof Error ? err.message : err);
  await prisma.$disconnect();
  process.exit(1);
});
