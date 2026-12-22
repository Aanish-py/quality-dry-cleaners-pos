import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSession, unauthorizedResponse, verifyCsrf } from '@/lib/auth/session';
import { parsePosConfig, serializeOrder } from '@/lib/orders/serializer';
import {
  formatReadyTemplate,
  formatUnclaimedReminderText,
  getWhatsAppAdapter
} from '@/lib/whatsapp/adapter';

const notifySchema = z.object({
  type: z.enum(['ready', 'unclaimed_reminder']).default('ready')
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }

  const { id } = await context.params;
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // allow empty body defaulting to 'ready'
  }

  const parsed = notifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid notification type' }, { status: 400 });
  }

  const [order, settingRow, shop] = await Promise.all([
    prisma.order.findFirst({
      where: { id, shopId: session.shopId },
      include: {
        lines: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { receivedAt: 'desc' } }
      }
    }),
    prisma.setting.findUnique({
      where: { shopId_key: { shopId: session.shopId, key: 'pos_config' } }
    }),
    prisma.shop.findUnique({ where: { id: session.shopId } })
  ]);

  if (!order || !shop) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  const config = parsePosConfig(settingRow?.valueJson);
  const dto = serializeOrder(order);
  const text =
    parsed.data.type === 'unclaimed_reminder'
      ? formatUnclaimedReminderText(dto, shop.name)
      : formatReadyTemplate(config.waTpl, dto, shop.name);

  try {
    const adapter = getWhatsAppAdapter();
    const result = await adapter.sendMessage({
      phone: dto.customerPhone,
      text
    });

    await prisma.auditLog.create({
      data: {
        shopId: session.shopId,
        actorUserId: session.userId,
        entityType: 'order',
        entityId: order.id,
        action: `notify_${parsed.data.type}`,
        diffJson: { channel: result.channel, billNumber: order.billNumber }
      }
    });

    return NextResponse.json({ ...result, text });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Notification dispatch failed';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
