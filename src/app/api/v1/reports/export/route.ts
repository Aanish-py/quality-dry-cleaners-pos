import { NextResponse } from 'next/server';
import {
  canViewReports,
  forbiddenResponse,
  getSession,
  unauthorizedResponse
} from '@/lib/auth/session';
import { buildShopReport, type ReportPeriod } from '@/lib/reports';
import { paiseToRupeesNumber } from '@/lib/money';
import { sanitizeCsvCell } from '@/lib/validation/common';

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!canViewReports(session.role)) {
    return forbiddenResponse('Only Owner or Manager can export reports');
  }

  const { searchParams } = new URL(req.url);
  const rawPeriod = searchParams.get('period');
  const period: ReportPeriod =
    rawPeriod === 'weekly' || rawPeriod === 'monthly' ? rawPeriod : 'daily';

  const report = await buildShopReport(session.shopId, period);

  const lines: string[] = [];
  lines.push(
    [
      'Bill Number',
      'Business Date (IST)',
      'Due Date (IST)',
      'Customer',
      'Phone',
      'Status',
      'Payment Status',
      'Total (INR)',
      'Paid (INR)',
      'Balance (INR)'
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );

  for (const o of report.orders) {
    lines.push(
      [
        o.billNumber,
        o.businessDate,
        o.dueDate,
        o.customerName,
        o.customerPhone,
        o.status,
        o.paymentStatus,
        paiseToRupeesNumber(o.totalPaise).toFixed(2),
        paiseToRupeesNumber(o.paidPaise).toFixed(2),
        paiseToRupeesNumber(o.balancePaise).toFixed(2)
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  const csvBody = lines.join('\r\n');
  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="qdc-report-${period}-${report.endIst}.csv"`,
      'Cache-Control': 'no-store'
    }
  });
}
