import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      service: 'quality-dry-cleaners-pos',
      timestampUtc: new Date().toISOString()
    });
  } catch (err) {
    console.error('Health check failed:', err);
    return NextResponse.json({ ok: false, error: 'Database unavailable' }, { status: 503 });
  }
}
