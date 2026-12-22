import { prisma } from '@/lib/db';
import type { AuthenticatedSession } from '@/lib/auth/session';
import { getCounterScope, todayIstIso } from '@/lib/dates';
import { parsePosConfig, serializeLabelTask, serializeOrder } from '@/lib/orders/serializer';
import type { BootstrapPayload } from '@/types/pos';

export async function loadShopBootstrap(
  session: AuthenticatedSession
): Promise<BootstrapPayload | null> {
  const shopId = session.shopId;
  const today = todayIstIso();

  const [
    shop,
    settingRow,
    counters,
    services,
    categories,
    garments,
    prices,
    orders,
    labelTasks,
    customers,
    todayStats,
    unpaidStats,
    totalOrdersCount
  ] = await Promise.all([
    prisma.shop.findUnique({ where: { id: shopId } }),
    prisma.setting.findUnique({ where: { shopId_key: { shopId, key: 'pos_config' } } }),
    prisma.billCounter.findMany({ where: { shopId } }),
    prisma.service.findMany({ where: { shopId }, orderBy: { sortOrder: 'asc' } }),
    prisma.category.findMany({ where: { shopId }, orderBy: { sortOrder: 'asc' } }),
    prisma.garment.findMany({ where: { shopId }, orderBy: { sortOrder: 'asc' } }),
    prisma.price.findMany({ where: { shopId } }),
    prisma.order.findMany({
      where: { shopId },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { receivedAt: 'desc' } }
      }
    }),
    prisma.labelTask.findMany({
      where: { shopId, order: { status: { not: 'cancelled' } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { items: true }
    }),
    prisma.customer.findMany({
      where: { shopId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      take: 500
    }),
    prisma.order.aggregate({
      where: { shopId, businessDate: today, status: { not: 'cancelled' } },
      _sum: { totalPaise: true },
      _count: { _all: true }
    }),
    prisma.order.aggregate({
      where: { shopId, status: { not: 'cancelled' }, paymentStatus: { not: 'paid' } },
      _sum: { totalPaise: true, paidPaise: true }
    }),
    prisma.order.count({ where: { shopId, status: { not: 'cancelled' } } })
  ]);

  if (!shop) return null;

  const config = parsePosConfig(settingRow?.valueJson);
  const defaultCounter = counters.find((c) => c.scope === 'default') ?? {
    nextValue: 1001,
    prefix: '',
    resetPolicy: 'none' as const
  };
  const activeScope = getCounterScope(defaultCounter.resetPolicy);
  const activeCounter = counters.find((c) => c.scope === activeScope) ?? defaultCounter;

  return {
    todayIst: today,
    user: {
      id: session.userId,
      name: session.userName,
      email: session.userEmail,
      role: session.role,
      shopId: session.shopId,
      shopName: shop.name
    },
    csrfToken: session.csrfToken,
    shop: {
      id: shop.id,
      name: shop.name,
      phone: shop.phone,
      address: shop.address,
      gstin: shop.gstin
    },
    counter: {
      nextValue: activeCounter.nextValue,
      prefix: defaultCounter.prefix,
      resetPolicy: defaultCounter.resetPolicy
    },
    config,
    catalog: {
      services,
      categories,
      garments,
      prices
    },
    kpis: {
      todayBilledPaise: todayStats._sum.totalPaise ?? 0,
      todayCount: todayStats._count._all,
      totalOrdersCount,
      unpaidTotalPaise: Math.max(
        0,
        (unpaidStats._sum.totalPaise ?? 0) - (unpaidStats._sum.paidPaise ?? 0)
      )
    },
    orders: orders.map(serializeOrder),
    labelTasks: labelTasks.map(serializeLabelTask),
    customers: customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone ?? '',
      notes: c.notes
    }))
  };
}
