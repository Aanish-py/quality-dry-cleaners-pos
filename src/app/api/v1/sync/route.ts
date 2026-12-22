import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSession, unauthorizedResponse, verifyCsrf } from '@/lib/auth/session';
import { computePaymentStatus } from '@/lib/money';
import { createOrderInTx, createOrderSchema } from '@/lib/orders/create-order';
import { serializeLabelTask, serializeOrder } from '@/lib/orders/serializer';
import { safeText } from '@/lib/validation/common';

const syncOpSchema = z.object({
  clientOpId: z.string().min(8).max(80),
  opType: z.enum([
    'create_order',
    'add_payment',
    'update_order_status',
    'toggle_label_item',
    'set_label_tagged'
  ]),
  payload: z.record(z.unknown())
});

const syncBatchSchema = z.object({
  ops: z.array(syncOpSchema).min(1).max(100)
});

const addPaymentPayloadSchema = z.object({
  orderId: z.string().min(1).optional(),
  orderClientUuid: z.string().min(8).optional(),
  mode: z.enum(['Cash', 'UPI', 'Card']),
  amountPaise: z.number().int().min(1).max(10_000_000),
  note: safeText(120).optional().default('')
});

const updateStatusPayloadSchema = z.object({
  orderId: z.string().min(1).optional(),
  orderClientUuid: z.string().min(8).optional(),
  status: z.enum(['received', 'ready', 'delivered'])
});

const toggleLabelItemPayloadSchema = z.object({
  labelTaskId: z.string().min(1),
  labelItemId: z.string().min(1)
});

const setLabelTaggedPayloadSchema = z.object({
  labelTaskId: z.string().min(1),
  tagged: z.boolean()
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = syncBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid sync payload' },
      { status: 400 }
    );
  }

  const results: Array<{
    clientOpId: string;
    opType: string;
    status: 'applied' | 'duplicate' | 'error';
    result?: unknown;
    error?: string;
  }> = [];

  // Map clientUuid -> resolved server orderId within the same sync batch
  const clientOrderMap = new Map<string, string>();

  for (const op of parsed.data.ops) {
    // 1. Check idempotency ledger
    const existingOp = await prisma.syncOp.findUnique({
      where: { shopId_clientOpId: { shopId: session.shopId, clientOpId: op.clientOpId } }
    });
    if (existingOp) {
      results.push({
        clientOpId: op.clientOpId,
        opType: op.opType,
        status: 'duplicate',
        result: existingOp.responseJson
      });
      continue;
    }

    try {
      const responseJson = await prisma.$transaction(async (tx) => {
        let out: Record<string, unknown> = {};
        let entityId: string | null = null;

        if (op.opType === 'create_order') {
          const orderInput = createOrderSchema.parse(op.payload);
          const created = await createOrderInTx(tx, {
            shopId: session.shopId,
            actorUserId: session.userId,
            actorRole: session.role,
            input: orderInput
          });
          if (orderInput.clientUuid) {
            clientOrderMap.set(orderInput.clientUuid, created.order.id);
          }
          entityId = created.order.id;
          out = {
            order: created.order,
            labelTask: created.labelTask,
            clientUuid: orderInput.clientUuid ?? null
          };
        } else if (op.opType === 'add_payment') {
          const p = addPaymentPayloadSchema.parse(op.payload);
          const resolvedId =
            (p.orderClientUuid ? clientOrderMap.get(p.orderClientUuid) : undefined) || p.orderId;
          const order = resolvedId
            ? await tx.order.findFirst({ where: { id: resolvedId, shopId: session.shopId } })
            : p.orderClientUuid
              ? await tx.order.findUnique({
                  where: {
                    shopId_clientUuid: { shopId: session.shopId, clientUuid: p.orderClientUuid }
                  }
                })
              : null;

          if (!order) throw new Error('ORDER_NOT_FOUND');
          if (order.status === 'cancelled') throw new Error('ORDER_CANCELLED');

          await tx.payment.create({
            data: {
              shopId: session.shopId,
              orderId: order.id,
              clientOpId: op.clientOpId,
              mode: p.mode,
              amountPaise: p.amountPaise,
              note: p.note,
              receivedById: session.userId
            }
          });
          const newPaid = order.paidPaise + p.amountPaise;
          const updated = await tx.order.update({
            where: { id: order.id },
            data: {
              paidPaise: newPaid,
              paymentStatus: computePaymentStatus(order.totalPaise, newPaid)
            },
            include: {
              lines: { orderBy: { createdAt: 'asc' } },
              payments: { orderBy: { receivedAt: 'desc' } }
            }
          });
          entityId = order.id;
          out = { order: serializeOrder(updated) };
        } else if (op.opType === 'update_order_status') {
          const p = updateStatusPayloadSchema.parse(op.payload);
          const resolvedId =
            (p.orderClientUuid ? clientOrderMap.get(p.orderClientUuid) : undefined) || p.orderId;
          const order = resolvedId
            ? await tx.order.findFirst({ where: { id: resolvedId, shopId: session.shopId } })
            : p.orderClientUuid
              ? await tx.order.findUnique({
                  where: {
                    shopId_clientUuid: { shopId: session.shopId, clientUuid: p.orderClientUuid }
                  }
                })
              : null;
          if (!order) throw new Error('ORDER_NOT_FOUND');
          if (order.status === 'cancelled') throw new Error('ORDER_CANCELLED');

          const updated = await tx.order.update({
            where: { id: order.id },
            data: {
              status: p.status,
              deliveredAt: p.status === 'delivered' ? new Date() : null
            },
            include: {
              lines: { orderBy: { createdAt: 'asc' } },
              payments: { orderBy: { receivedAt: 'desc' } }
            }
          });
          entityId = order.id;
          out = { order: serializeOrder(updated) };
        } else if (op.opType === 'toggle_label_item') {
          const p = toggleLabelItemPayloadSchema.parse(op.payload);
          const item = await tx.labelItem.findFirst({
            where: { id: p.labelItemId, labelTaskId: p.labelTaskId, shopId: session.shopId }
          });
          if (!item) throw new Error('LABEL_ITEM_NOT_FOUND');
          await tx.labelItem.update({
            where: { id: item.id },
            data: { checked: !item.checked, checkedAt: !item.checked ? new Date() : null }
          });
          const lt = await tx.labelTask.findUniqueOrThrow({
            where: { id: p.labelTaskId },
            include: { items: true }
          });
          entityId = lt.id;
          out = { labelTask: serializeLabelTask(lt) };
        } else if (op.opType === 'set_label_tagged') {
          const p = setLabelTaggedPayloadSchema.parse(op.payload);
          const lt = await tx.labelTask.findFirst({
            where: { id: p.labelTaskId, shopId: session.shopId }
          });
          if (!lt) throw new Error('LABEL_TASK_NOT_FOUND');
          await tx.labelItem.updateMany({
            where: { labelTaskId: lt.id, shopId: session.shopId },
            data: { checked: p.tagged, checkedAt: p.tagged ? new Date() : null }
          });
          const updated = await tx.labelTask.update({
            where: { id: lt.id },
            data: {
              tagged: p.tagged,
              taggedAt: p.tagged ? new Date() : null,
              taggedById: p.tagged ? session.userId : null
            },
            include: { items: true }
          });
          entityId = lt.id;
          out = { labelTask: serializeLabelTask(updated) };
        }

        await tx.syncOp.create({
          data: {
            shopId: session.shopId,
            clientOpId: op.clientOpId,
            opType: op.opType,
            entityId,
            status: 'applied',
            responseJson: out as never
          }
        });

        return out;
      });

      results.push({
        clientOpId: op.clientOpId,
        opType: op.opType,
        status: 'applied',
        result: responseJson
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync operation failed';
      results.push({
        clientOpId: op.clientOpId,
        opType: op.opType,
        status: 'error',
        error: msg
      });
    }
  }

  return NextResponse.json({ results });
}
