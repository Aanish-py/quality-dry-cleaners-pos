import React, { useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { LabelItemDto, LabelTaskDto, Lang, ServiceDto } from '@/types/pos';
import { localizedName, type Translations } from '@/lib/i18n/translations';

interface LabelsViewProps {
  labelTasks: LabelTaskDto[];
  services: ServiceDto[];
  lang: Lang;
  isDesktop: boolean;
  t: Translations;
  onToggleLabelItem: (taskId: string, labelItemId: string) => Promise<void>;
  onSetTaskTagged: (taskId: string, tagged: boolean) => Promise<void>;
}

function summarizePills(items: LabelItemDto[]) {
  const counts: Record<string, number> = {};
  for (const it of items) {
    counts[it.serviceCode] = (counts[it.serviceCode] || 0) + it.qty;
  }
  return Object.entries(counts).map(([code, qty]) => {
    const cls = code === 'DC' ? 'tag-dc' : code === 'RP' ? 'tag-rp' : 'tag-ot';
    return (
      <span key={code} className={`tag-pill ${cls}`}>
        {qty} {code}
      </span>
    );
  });
}

export function LabelsView({
  labelTasks,
  services,
  lang,
  isDesktop,
  t,
  onToggleLabelItem,
  onSetTaskTagged
}: LabelsViewProps) {
  const [filter, setFilter] = useState<'untagged' | 'tagged'>('untagged');
  const [page, setPage] = useState(0);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isTaggedTab = filter === 'tagged';
  const filtered = labelTasks.filter((b) => b.tagged === isTaggedTab);
  const untaggedCount = labelTasks.filter((b) => !b.tagged).length;
  const taggedCount = labelTasks.filter((b) => b.tagged).length;

  const perPage = isDesktop ? 24 : 16;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = page >= totalPages ? 0 : page;
  const pageItems = filtered.slice(safePage * perPage, (safePage + 1) * perPage);

  const openTask = openTaskId ? (labelTasks.find((b) => b.id === openTaskId) ?? null) : null;
  const svcById = new Map(services.map((s) => [s.id, s]));

  return (
    <div className="view">
      <div className="view-pad">
        <div className="seg-toggle" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!isTaggedTab}
            className={`seg-btn ${!isTaggedTab ? 'active' : ''}`}
            onClick={() => {
              setFilter('untagged');
              setPage(0);
            }}
          >
            {t.untagged} ({untaggedCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isTaggedTab}
            className={`seg-btn ${isTaggedTab ? 'active' : ''}`}
            onClick={() => {
              setFilter('tagged');
              setPage(0);
            }}
          >
            {t.tagged} ({taggedCount})
          </button>
        </div>

        <div className="labels-grid-4">
          {pageItems.length ? (
            pageItems.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`label-box ${b.tagged ? 'is-tagged' : ''}`}
                onClick={() => setOpenTaskId(b.id)}
              >
                <span className="label-box-hole" aria-hidden="true" />
                <span className="label-box-num">{b.billNumber}</span>
                <span className="label-box-name">{b.customerName}</span>
                <div className="tag-mini-row">{summarizePills(b.items)}</div>
              </button>
            ))
          ) : (
            <div className="empty-box">{t.noLabels}</div>
          )}
        </div>

        <div className="pager">
          <button
            type="button"
            className="pager-btn"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            {t.prev}
          </button>
          <span>
            {safePage + 1} {t.pageOf} {totalPages}
          </span>
          <button
            type="button"
            className="pager-btn"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
          >
            {t.next}
          </button>
        </div>
      </div>

      {openTask ? (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenTaskId(null);
          }}
        >
          <div className="modal-box" role="dialog" aria-modal="true" aria-label={t.labelItems}>
            <div className="modal-head">
              <div>
                <h2>
                  Bill {openTask.billNumber} · {openTask.customerName}
                </h2>
                <div
                  className="tag-mini-row"
                  style={{ justifyContent: 'flex-start', marginTop: 4 }}
                >
                  {summarizePills(openTask.items)}
                </div>
              </div>
              <button
                type="button"
                className="close-btn"
                onClick={() => setOpenTaskId(null)}
                aria-label="Close"
              >
                <PosIcon name="x" size={17} strokeWidth={2.2} />
              </button>
            </div>

            <div className="modal-body">
              {openTask.items.length > 0 ? (
                <div className="label-progress-wrap">
                  <div className="label-progress-track">
                    <div
                      className="label-progress-fill"
                      style={{
                        width: `${Math.round(
                          (openTask.items.filter((i) => i.checked).length / openTask.items.length) *
                            100
                        )}%`
                      }}
                    />
                  </div>
                  <span className="label-progress-text">
                    {openTask.items.filter((i) => i.checked).length} / {openTask.items.length}
                  </span>
                </div>
              ) : null}
              {openTask.items.map((it) => {
                const svc = it.serviceId ? svcById.get(it.serviceId) : null;
                const svcLabel = svc ? localizedName(svc, lang) : it.serviceCode;
                return (
                  <button
                    key={it.id}
                    type="button"
                    className={`chk-row ${it.checked ? 'checked' : ''}`}
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onToggleLabelItem(openTask.id, it.id);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <span className="chk-box">
                      {it.checked ? <PosIcon name="check" size={15} strokeWidth={2.8} /> : null}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          fontSize: 15,
                          fontWeight: 600,
                          fontVariantNumeric: 'tabular-nums',
                          color: 'var(--navy)'
                        }}
                      >
                        {it.itemName} × {it.qty}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>
                        {svcLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="modal-foot">
              <button
                type="button"
                className={openTask.tagged ? 'btn-danger' : 'btn-primary'}
                style={{ width: '100%' }}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onSetTaskTagged(openTask.id, !openTask.tagged);
                    setOpenTaskId(null);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {openTask.tagged ? t.markUntagged : t.markTagged}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
