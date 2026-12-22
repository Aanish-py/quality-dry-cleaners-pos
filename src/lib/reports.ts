import { prisma } from '@/lib/db';
import { addDaysToIstIso, todayIstIso, toIstDateIso } from '@/lib/dates';
import { parsePosConfig } from '@/lib/orders/serializer';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export function getReportDateRange(period: ReportPeriod, now: Date = new Date()) {
  const endIst = todayIstIso(now);
  if (period === 'daily') {
    return { startIst: endIst, endIst };
  }
  if (period === 'weekly') {
    return { startIst: addDaysToIstIso(endIst, -6), endIst };
  }
  return { startIst: `${endIst.slice(0, 7)}-01`, endIst };
}

export async function buildShopReport(shopId: string, period: ReportPeriod) {
  const now = new Date();
  const today = todayIstIso(now);
  const { startIst, endIst } = getReportDateRange(period, now);

  const [settingRow, orders, payments] = await Promise.all([
    prisma.setting.findUnique({ where: { shopId_key: { shopId, key: 'pos_config' } } }),
    prisma.order.findMany({
      where: {
        shopId,
        status: { not: 'cancelled' },
        businessDate: { gte: startIst, lte: endIst }
      },
      include: {
        lines: true
      },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.payment.findMany({
      where: {
        shopId,
        order: { status: { not: 'cancelled' } }
      },
      orderBy: { receivedAt: 'desc' }
    })
  ]);

  const config = parsePosConfig(settingRow?.valueJson);
  const unclaimedCutoff = addDaysToIstIso(today, -config.unclaimedReminderDays);

  const [overdueCount, unclaimedCount] = await Promise.all([
    prisma.order.count({
      where: {
        shopId,
        status: { in: ['received', 'ready'] },
        dueDate: { lt: today }
      }
    }),
    prisma.order.count({
      where: {
        shopId,
        status: { in: ['received', 'ready'] },
        dueDate: { lte: unclaimedCutoff }
      }
    })
  ]);

  let totalBilledPaise = 0;
  let pendingPaise = 0;
  let paidInOrdersPaise = 0;

  const byServiceMap = new Map<
    string,
    { serviceCode: string; serviceName: string; itemQty: number; revenuePaise: number }
  >();
  const byCustomerMap = new Map<
    string,
    { name: string; phone: string; orderCount: number; totalPaise: number; duesPaise: number }
  >();

  for (const o of orders) {
    totalBilledPaise += o.totalPaise;
    paidInOrdersPaise += o.paidPaise;
    pendingPaise += Math.max(0, o.totalPaise - o.paidPaise);

    for (const l of o.lines) {
      const key = l.serviceCodeSnap || 'OTHER';
      const cur = byServiceMap.get(key) ?? {
        serviceCode: key,
        serviceName: l.serviceNameSnap || key,
        itemQty: 0,
        revenuePaise: 0
      };
      cur.itemQty += l.qty;
      cur.revenuePaise += l.lineTotalPaise;
      byServiceMap.set(key, cur);
    }

    const custKey = o.customerPhoneSnap || o.customerNameSnap;
    const custCur = byCustomerMap.get(custKey) ?? {
      name: o.customerNameSnap,
      phone: o.customerPhoneSnap,
      orderCount: 0,
      totalPaise: 0,
      duesPaise: 0
    };
    custCur.orderCount += 1;
    custCur.totalPaise += o.totalPaise;
    custCur.duesPaise += Math.max(0, o.totalPaise - o.paidPaise);
    byCustomerMap.set(custKey, custCur);
  }

  const paymentModeSplit: Record<'Cash' | 'UPI' | 'Card', number> = {
    Cash: 0,
    UPI: 0,
    Card: 0
  };
  let collectedInPeriodPaise = 0;

  for (const p of payments) {
    const pIst = toIstDateIso(p.receivedAt);
    if (pIst >= startIst && pIst <= endIst) {
      const signed = p.isRefund ? -p.amountPaise : p.amountPaise;
      collectedInPeriodPaise += signed;
      paymentModeSplit[p.mode] += signed;
    }
  }

  const byService = Array.from(byServiceMap.values()).sort(
    (a, b) => b.revenuePaise - a.revenuePaise
  );
  const topCustomers = Array.from(byCustomerMap.values())
    .sort((a, b) => b.totalPaise - a.totalPaise)
    .slice(0, 10);

  return {
    period,
    startIst,
    endIst,
    orderCount: orders.length,
    totalBilledPaise,
    collectedInPeriodPaise,
    paidOnPeriodBillsPaise: paidInOrdersPaise,
    pendingPaise,
    paymentModeSplit,
    byService,
    topCustomers,
    overdueCount,
    unclaimedCount,
    unclaimedThresholdDays: config.unclaimedReminderDays,
    orders: orders.map((o) => ({
      billNumber: o.billNumber,
      businessDate: o.businessDate,
      dueDate: o.dueDate,
      customerName: o.customerNameSnap,
      customerPhone: o.customerPhoneSnap,
      status: o.status,
      paymentStatus: o.paymentStatus,
      totalPaise: o.totalPaise,
      paidPaise: o.paidPaise,
      balancePaise: Math.max(0, o.totalPaise - o.paidPaise)
    }))
  };
}
