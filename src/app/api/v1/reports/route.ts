import { NextResponse } from 'next/server';
import {
  canViewReports,
  forbiddenResponse,
  getSession,
  unauthorizedResponse
} from '@/lib/auth/session';
import { buildShopReport, type ReportPeriod } from '@/lib/reports';

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!canViewReports(session.role)) {
    return forbiddenResponse('Only Owner or Manager can view reports');
  }

  const { searchParams } = new URL(req.url);
  const rawPeriod = searchParams.get('period');
  const period: ReportPeriod =
    rawPeriod === 'weekly' || rawPeriod === 'monthly' ? rawPeriod : 'daily';

  const report = await buildShopReport(session.shopId, period);
  return NextResponse.json({ report });
}
