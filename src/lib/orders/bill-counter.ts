import type { CounterResetPolicy, Prisma } from '@prisma/client';
import { getCounterScope } from '@/lib/dates';

export interface AllocatedBillNumber {
  billNumber: string;
  billSeq: number;
  scope: string;
}

/**
 * Atomically allocates the next bill number for a shop inside an active Prisma transaction.
 * Uses PostgreSQL atomic increment (`nextValue: { increment: 1 }`) so concurrent requests
 * never receive duplicate bill numbers.
 */
export async function allocateNextBillNumber(
  tx: Prisma.TransactionClient,
  shopId: string,
  now: Date = new Date()
): Promise<AllocatedBillNumber> {
  let baseCounter = await tx.billCounter.findUnique({
    where: { shopId_scope: { shopId, scope: 'default' } }
  });

  if (!baseCounter) {
    baseCounter = await tx.billCounter.create({
      data: {
        shopId,
        scope: 'default',
        nextValue: 1001,
        prefix: '',
        resetPolicy: 'none'
      }
    });
  }

  const policy: CounterResetPolicy = baseCounter.resetPolicy;
  const targetScope = getCounterScope(policy, now);
  const prefix = baseCounter.prefix || '';

  if (targetScope !== 'default') {
    await tx.billCounter.upsert({
      where: { shopId_scope: { shopId, scope: targetScope } },
      update: {},
      create: {
        shopId,
        scope: targetScope,
        nextValue: 1,
        prefix,
        resetPolicy: policy
      }
    });
  }

  const updated = await tx.billCounter.update({
    where: { shopId_scope: { shopId, scope: targetScope } },
    data: { nextValue: { increment: 1 } }
  });

  const seq = updated.nextValue - 1;
  return {
    billNumber: `${prefix}${seq}`,
    billSeq: seq,
    scope: targetScope
  };
}
