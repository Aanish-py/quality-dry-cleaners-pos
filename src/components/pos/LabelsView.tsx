import React, { useMemo, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { LabelItemDto, LabelTaskDto, Lang, OrderDto, ServiceDto } from '@/types/pos';
import { localizedName, type Translations } from '@/lib/i18n/translations';
import { groupByIstDate, toIstDateIso } from '@/lib/dates';

interface LabelsViewProps {
  labelTasks: LabelTaskDto[];
  orders: OrderDto[];
  todayIst: string;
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
  orders,
  todayIst,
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

  const orderById = useMemo(() => new Map(orders.map((o) => [o.id, o])), [orders]);

  // Exclude label tasks belonging to cancelled orders cleanly
  const validTasks = useMemo(
    () => labelTasks.filter((lt) => orderById.get(lt.orderId)?.status !== 'cancelled'),
    [labelTasks, orderById]
  );

  const isTaggedTab = filter === 'tagged';
  const filtered = validTasks.filter((b) => b.tagged === isTaggedTab);
  const untaggedTasks = validTasks.filter((b) => !b.tagged);
  const untaggedCount = untaggedTasks.length;
  const taggedCount = validTasks.length - untaggedCount;
  const untaggedPieces = untaggedTasks.reduce(
    (sum, lt) => sum + lt.items.reduce((s, it) => s + (it.checked ? 0 : it.qty), 0),
    0
  );

  const perPage = isDesktop ? 24 : 16;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = page >= totalPages ? 0 : page;
  const pageItems = filtered.slice(safePage * perPage, (safePage + 1) * perPage);

  const dateGroups = useMemo(
    () =>
      groupByIstDate(
        pageItems,
        (lt) => {
          const ord = orderById.get(lt.orderId);
          if (ord?.businessDate) return ord.businessDate;
          return toIstDateIso(new Date(lt.createdAt || lt.updatedAt));
        },
        todayIst,
        { today: t.todayLbl, yesterday: t.yesterdayLbl, older: t.olderDatesLbl },
        true
      ),
    [pageItems, orderById, todayIst, t.todayLbl, t.yesterdayLbl, t.olderDatesLbl]
  );

  const openTask = openTaskId ? (validTasks.find((b) => b.id === openTaskId) ?? null) : null;
  const svcById = new Map(services.map((s) => [s.id, s]));

  return (
    <div className="view">
      <div className="view-pad">
        <div className="labels-header-bar">
          <div className="seg-toggle" role="tablist" style={{ flex: 1 }}>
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
          {!isTaggedTab && untaggedPieces > 0 ? (
            <div className="labels-pending-pill">
              <PosIcon name="tag" size={14} strokeWidth={2.2} />
              <span>
                {untaggedPieces} {t.items}
              </span>
            </div>
          ) : null}
        </div>

        {pageItems.length ? (
          <div className="date-groups-stack">
            {dateGroups.map((grp) => (
              <section key={grp.key} className="date-section">
                <div className="date-separator">
                  <span className="date-sep-label">{grp.label}</span>
                  <span className="date-sep-line" aria-hidden="true" />
                  <span className="date-sep-count">{grp.items.length}</span>
                </div>
                <div className="labels-grid-4">
                  {grp.items.map((b) => {
                    const checkedItems = b.items.filter((i) => i.checked).length;
                    const totalItems = b.items.length;
                    const pct = totalItems > 0 ? Math.round((checkedItems / totalItems) * 100) : 0;
                    const ord = orderById.get(b.orderId);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={`label-box label-box-v2 ${b.tagged ? 'is-tagged' : ''}`}
                        onClick={() => setOpenTaskId(b.id)}
                      >
                        <span className="label-box-hole" aria-hidden="true" />
                        <div className="label-box-top">
                          <span className="label-box-num">{b.billNumber}</span>
                          {totalItems > 0 ? (
                            <span className={`label-step-chip ${b.tagged ? 'done' : ''}`}>
                              {checkedItems}/{totalItems}
                            </span>
                          ) : null}
                        </div>
                        <span className="label-box-name">{b.customerName}</span>
                        <div className="tag-mini-row">{summarizePills(b.items)}</div>
                        <div className="label-card-footer">
                          <div className="label-card-bar">
                            <span
                              className="label-card-bar-fill"
                              style={{ width: `${b.tagged ? 100 : pct}%` }}
                            />
                          </div>
                          {ord?.dueNice ? (
                            <span className="label-card-due">{ord.dueNice}</span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="labels-grid-4">
            <div className="empty-box">{t.noLabels}</div>
          </div>
        )}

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
