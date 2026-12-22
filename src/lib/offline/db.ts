import Dexie, { type Table } from 'dexie';
import type { BootstrapPayload } from '@/types/pos';

export interface CachedBootstrapRecord {
  shopId: string;
  payload: BootstrapPayload;
  updatedAt: string;
}

export type SyncOpType =
  'create_order' | 'add_payment' | 'update_order_status' | 'toggle_label_item' | 'set_label_tagged';

export interface OutboxOp {
  id?: number;
  shopId: string;
  clientOpId: string;
  opType: SyncOpType;
  payload: Record<string, unknown>;
  createdAt: string;
  retryCount: number;
  lastError?: string;
}

class QdcOfflineDatabase extends Dexie {
  snapshots!: Table<CachedBootstrapRecord, string>;
  outbox!: Table<OutboxOp, number>;

  constructor() {
    super('qdc_pos_offline_v1');
    this.version(1).stores({
      snapshots: 'shopId, updatedAt',
      outbox: '++id, shopId, clientOpId, createdAt'
    });
  }
}

export const offlineDb = typeof window !== 'undefined' ? new QdcOfflineDatabase() : null;

export async function saveCachedSnapshot(payload: BootstrapPayload): Promise<void> {
  if (!offlineDb) return;
  try {
    await offlineDb.snapshots.put({
      shopId: payload.shop.id,
      payload,
      updatedAt: new Date().toISOString()
    });
  } catch {
    // Ignore IndexedDB quota/private-mode errors
  }
}

export async function loadCachedSnapshot(shopId?: string): Promise<BootstrapPayload | null> {
  if (!offlineDb) return null;
  try {
    if (shopId) {
      const rec = await offlineDb.snapshots.get(shopId);
      return rec?.payload ?? null;
    }
    const latest = await offlineDb.snapshots.orderBy('updatedAt').last();
    return latest?.payload ?? null;
  } catch {
    return null;
  }
}

export async function enqueueOutboxOp(
  op: Omit<OutboxOp, 'id' | 'createdAt' | 'retryCount'>
): Promise<void> {
  if (!offlineDb) return;
  await offlineDb.outbox.add({
    ...op,
    createdAt: new Date().toISOString(),
    retryCount: 0
  });
}

export async function getPendingOutboxOps(shopId: string): Promise<OutboxOp[]> {
  if (!offlineDb) return [];
  return offlineDb.outbox.where('shopId').equals(shopId).sortBy('id');
}

export async function removeOutboxOps(ids: number[]): Promise<void> {
  if (!offlineDb || !ids.length) return;
  await offlineDb.outbox.bulkDelete(ids);
}

export async function markOutboxOpFailed(id: number, error: string): Promise<void> {
  if (!offlineDb) return;
  const existing = await offlineDb.outbox.get(id);
  if (!existing) return;
  await offlineDb.outbox.update(id, {
    retryCount: existing.retryCount + 1,
    lastError: error
  });
}
