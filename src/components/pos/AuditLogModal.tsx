import React, { useEffect, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { Translations } from '@/lib/i18n/translations';

interface AuditRow {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  reason: string | null;
  diffJson: unknown;
  actorName: string;
  actorRole: string;
  createdAtIst: string;
}

export function AuditLogModal({
  open,
  t,
  onClose
}: {
  open: boolean;
  t: Translations;
  onClose: () => void;
}) {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch(`/api/v1/audit?page=${page}&limit=25`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) {
          setItems(json.items || []);
          setTotalPages(json.totalPages || 1);
        }
      })
      .finally(() => setLoading(false));
  }, [open, page]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box" style={{ maxWidth: 540 }} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>{t.auditLogBtn}</h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <PosIcon name="x" size={17} strokeWidth={2.2} />
          </button>
        </div>
        <div className="modal-body">
          {loading ? (
            <div className="hint" style={{ textAlign: 'center' }}>
              Loading...
            </div>
          ) : items.length === 0 ? (
            <div className="empty-box" style={{ minHeight: 100 }}>
              {t.noOrders}
            </div>
          ) : (
            items.map((r) => (
              <div key={r.id} className="audit-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                  <strong style={{ color: 'var(--navy)' }}>
                    {r.entityType}:{r.action}
                  </strong>
                  <span style={{ color: 'var(--muted)' }}>{r.createdAtIst}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {r.actorName} ({r.actorRole}){r.reason ? ` · ${r.reason}` : ''}
                </div>
                {r.diffJson ? (
                  <div
                    style={{
                      fontSize: 11,
                      fontVariantNumeric: 'tabular-nums',
                      color: 'var(--navy)',
                      wordBreak: 'break-word'
                    }}
                  >
                    {JSON.stringify(r.diffJson)}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
        {totalPages > 1 ? (
          <div className="modal-foot">
            <div className="pager">
              <button
                type="button"
                className="pager-btn"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t.prev}
              </button>
              <span>
                {page} {t.pageOf} {totalPages}
              </span>
              <button
                type="button"
                className="pager-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                {t.next}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
