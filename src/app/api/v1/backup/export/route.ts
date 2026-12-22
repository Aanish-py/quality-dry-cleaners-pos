import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  canExportOrRestoreData,
  forbiddenResponse,
  getSession,
  unauthorizedResponse
} from '@/lib/auth/session';
import { todayIstIso } from '@/lib/dates';
import { paiseToRupeesNumber } from '@/lib/money';
import { parsePosConfig, serializeLabelTask, serializeOrder } from '@/lib/orders/serializer';
import { sanitizeCsvCell } from '@/lib/validation/common';

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!canExportOrRestoreData(session.role)) {
    return forbiddenResponse('Only Owner or Manager can export shop backups');
  }

  const { searchParams } = new URL(req.url);
  const format = searchParams.get('format') === 'csv' ? 'csv' : 'json';
  const shopId = session.shopId;

  const [
    shop,
    settingRow,
    counters,
    services,
    categories,
    garments,
    prices,
    customers,
    orders,
    labelTasks
  ] = await Promise.all([
    prisma.shop.findUnique({ where: { id: shopId } }),
    prisma.setting.findUnique({ where: { shopId_key: { shopId, key: 'pos_config' } } }),
    prisma.billCounter.findMany({ where: { shopId } }),
    prisma.service.findMany({ where: { shopId }, orderBy: { sortOrder: 'asc' } }),
    prisma.category.findMany({ where: { shopId }, orderBy: { sortOrder: 'asc' } }),
    prisma.garment.findMany({ where: { shopId }, orderBy: { sortOrder: 'asc' } }),
    prisma.price.findMany({ where: { shopId } }),
    prisma.customer.findMany({ where: { shopId, deletedAt: null } }),
    prisma.order.findMany({
      where: { shopId },
      orderBy: { createdAt: 'desc' },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { receivedAt: 'desc' } }
      }
    }),
    prisma.labelTask.findMany({
      where: { shopId },
      orderBy: { createdAt: 'desc' },
      include: { items: true }
    })
  ]);

  if (!shop) {
    return NextResponse.json({ error: 'Shop not found' }, { status: 404 });
  }

  const today = todayIstIso();

  if (format === 'csv') {
    const rows: string[] = [];
    rows.push(
      [
        'Bill No',
        'Business Date',
        'Due Date',
        'Customer Name',
        'Customer Phone',
        'Status',
        'Payment Status',
        'Subtotal (INR)',
        'Express (INR)',
        'Discount (INR)',
        'GST (INR)',
        'Total (INR)',
        'Paid (INR)',
        'Items Summary'
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );

    for (const o of orders) {
      const itemsSummary = o.lines
        .map((l) => `${l.garmentNameSnap} (${l.serviceCodeSnap}) x${l.qty}`)
        .join('; ');
      rows.push(
        [
          o.billNumber,
          o.businessDate,
          o.dueDate,
          o.customerNameSnap,
          o.customerPhoneSnap,
          o.status,
          o.paymentStatus,
          paiseToRupeesNumber(o.subtotalPaise).toFixed(2),
          paiseToRupeesNumber(o.expressSurchargePaise).toFixed(2),
          paiseToRupeesNumber(o.discountPaise).toFixed(2),
          paiseToRupeesNumber(o.gstPaise).toFixed(2),
          paiseToRupeesNumber(o.totalPaise).toFixed(2),
          paiseToRupeesNumber(o.paidPaise).toFixed(2),
          itemsSummary
        ]
          .map(sanitizeCsvCell)
          .join(',')
      );
    }

    return new NextResponse(rows.join('\r\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="qdc-backup-${today}.csv"`,
        'Cache-Control': 'no-store'
      }
    });
  }

  const snapshot = {
    version: 2,
    exportedAtUtc: new Date().toISOString(),
    shop: {
      id: shop.id,
      name: shop.name,
      phone: shop.phone,
      address: shop.address,
      gstin: shop.gstin
    },
    config: parsePosConfig(settingRow?.valueJson),
    counters: counters.map((c) => ({
      scope: c.scope,
      nextValue: c.nextValue,
      prefix: c.prefix,
      resetPolicy: c.resetPolicy
    })),
    catalog: {
      services,
      categories,
      garments,
      prices
    },
    customers: customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone ?? '',
      notes: c.notes
    })),
    orders: orders.map(serializeOrder),
    labelTasks: labelTasks.map(serializeLabelTask)
  };

  return NextResponse.json(snapshot, {
    headers: {
      'Cache-Control': 'no-store'
    }
  });
}
