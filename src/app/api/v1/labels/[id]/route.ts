import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSession, unauthorizedResponse, verifyCsrf } from '@/lib/auth/session';
import { serializeLabelTask } from '@/lib/orders/serializer';

const patchLabelSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('toggle_item'),
    labelItemId: z.string().min(1)
  }),
  z.object({
    action: z.literal('set_tagged'),
    tagged: z.boolean()
  })
]);

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();
  if (!(await verifyCsrf(session))) {
    return NextResponse.json({ error: 'CSRF validation failed' }, { status: 403 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = patchLabelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed' },
      { status: 400 }
    );
  }

  const task = await prisma.labelTask.findFirst({
    where: { id, shopId: session.shopId },
    include: { items: true }
  });

  if (!task) {
    return NextResponse.json({ error: 'Label checklist not found' }, { status: 404 });
  }

  const payload = parsed.data;
  const updated = await prisma.$transaction(async (tx) => {
    if (payload.action === 'toggle_item') {
      const target = task.items.find((it) => it.id === payload.labelItemId);
      if (!target) throw new Error('ITEM_NOT_FOUND');

      await tx.labelItem.update({
        where: { id: target.id },
        data: {
          checked: !target.checked,
          checkedAt: !target.checked ? new Date() : null
        }
      });
    } else {
      const tagged = payload.tagged;
      await tx.labelItem.updateMany({
        where: { labelTaskId: task.id, shopId: session.shopId },
        data: {
          checked: tagged,
          checkedAt: tagged ? new Date() : null
        }
      });

      await tx.labelTask.update({
        where: { id: task.id },
        data: {
          tagged,
          taggedAt: tagged ? new Date() : null,
          taggedById: tagged ? session.userId : null
        }
      });

      await tx.auditLog.create({
        data: {
          shopId: session.shopId,
          actorUserId: session.userId,
          entityType: 'label_task',
          entityId: task.id,
          action: tagged ? 'mark_tagged' : 'mark_untagged',
          diffJson: { billNumber: task.billNumber }
        }
      });
    }

    return tx.labelTask.findUniqueOrThrow({
      where: { id: task.id },
      include: { items: true }
    });
  });

  return NextResponse.json({ labelTask: serializeLabelTask(updated) });
}
