import React, { useEffect, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { LabelTaskDto, OrderDto } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';
import { formatInr } from '@/lib/money';
import { useHoldPress } from '@/lib/useHoldPress';

interface DashboardViewProps {
  orders: OrderDto[];
  labelTasks: LabelTaskDto[];
  todayIst: string;
  isDesktop: boolean;
  canViewReports: boolean;
  search: string;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  t: Translations;
  onSearchChange: (q: string) => void;
  onOpenOrder: (orderId: string) => void;
  onOpenCustomers: () => void;
  onOpenReports: () => void;
}

export function DashboardView({
  orders,
  labelTasks,
  todayIst,
  isDesktop,
  canViewReports,
  search,
  searchInputRef,
  t,
  onSearchChange,
  onOpenOrder,
  onOpenCustomers,
  onOpenReports
}: DashboardViewProps) {
  const [page, setPage] = useState(0);
  const holdPress = useHoldPress();

  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const q = search.trim().toLowerCase();
  const filtered = activeOrders.filter(
    (o) =>
      !q ||
      o.billNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.customerPhone.includes(q)
  );

  const todayTotalPaise = activeOrders
    .filter((o) => o.businessDate === todayIst)
    .reduce((sum, o) => sum + o.totalPaise, 0);

  const unpaidTotalPaise = activeOrders
    .filter((o) => o.paymentStatus !== 'paid')
    .reduce((sum, o) => sum + o.balancePaise, 0);

  const pendingTags = labelTasks.filter((b) => !b.tagged).length;

  const perPage = isDesktop ? 12 : 6;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = page >= totalPages ? 0 : page;
  const pageItems = filtered.slice(safePage * perPage, (safePage + 1) * perPage);

  useEffect(() => {
    setPage(0);
  }, [search]);

  return (
    <div className="view">
      <div className="view-pad">
        <div className="stats-grid">
          <div className="stat-card stat-card-teal">
            <div className="stat-head">
              <span className="stat-lbl">{t.todaySales}</span>
              <span className="stat-icon">
                <PosIcon name="wallet" size={16} color="var(--accent)" />
              </span>
            </div>
            <div className="stat-val">{formatInr(todayTotalPaise)}</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-lbl">{t.totalOrders}</span>
              <span className="stat-icon">
                <PosIcon name="receipt" size={16} color="var(--navy)" />
              </span>
            </div>
            <div className="stat-val">{activeOrders.length}</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-lbl">{t.pendingTags}</span>
              <span className="stat-icon">
                <PosIcon name="tag" size={16} color={pendingTags ? 'var(--red)' : 'var(--green)'} />
              </span>
            </div>
            <div
              className="stat-val"
              style={{ color: pendingTags ? 'var(--red)' : 'var(--green)' }}
            >
              {pendingTags}
            </div>
          </div>

          <div className="stat-card stat-card-unpaid">
            <div className="stat-head">
              <span className="stat-lbl">{t.unpaidAmt}</span>
              <span className="stat-icon">
                <PosIcon
                  name="clock"
                  size={16}
                  color={unpaidTotalPaise ? 'var(--amber)' : 'var(--green)'}
                />
              </span>
            </div>
            <div
              className="stat-val"
              style={{ color: unpaidTotalPaise ? 'var(--amber)' : 'var(--green)' }}
            >
              {formatInr(unpaidTotalPaise)}
            </div>
          </div>
        </div>

        <div className="dash-toolbar">
          <div className="search-wrap">
            <span className="search-icon" aria-hidden="true">
              <PosIcon name="search" size={17} />
            </span>
            <input
              ref={searchInputRef}
              id="dash-search"
              className="search-inp"
              type="search"
              placeholder={t.searchPh}
              aria-label={t.searchPh}
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>
          <div className="dash-toolbar-actions">
            <button type="button" className="mini-pill-btn" onClick={onOpenCustomers}>
              <PosIcon name="users" size={16} />
              <span>{t.customersBtn}</span>
            </button>
            {canViewReports ? (
              <button type="button" className="mini-pill-btn" onClick={onOpenReports}>
                <PosIcon name="chart" size={16} />
                <span>{t.reportsBtn}</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="dash-list">
          {pageItems.length ? (
            pageItems.map((o) => {
              const isHist = o.status === 'delivered';
              const isOverdue = !isHist && o.dueDate < todayIst;
              const statusText = isHist ? t.delivered : isOverdue ? t.overdue : t.inProgress;
              const unpaidSuffix =
                o.paymentStatus === 'paid'
                  ? ''
                  : o.paymentStatus === 'partial'
                    ? ` · ${t.partial}`
                    : ` · ${t.unpaid}`;

              return (
                <button
                  key={o.id}
                  type="button"
                  className={`dash-row ${isOverdue ? 'is-overdue' : isHist ? 'is-hist' : ''}`}
                  {...holdPress.getHandlers(() => onOpenOrder(o.id))}
                >
                  <span className="dash-token">{o.billNumber}</span>
                  <div className="dash-info">
                    <div className="dash-name">{o.customerName}</div>
                    <div
                      className="dash-sub"
                      style={isOverdue ? { color: 'var(--red)' } : undefined}
                    >
                      {o.dueNice} · {statusText}
                      {unpaidSuffix}
                    </div>
                  </div>
                  <div className={`dash-amt ${o.paymentStatus !== 'paid' ? 'unpaid' : ''}`}>
                    {formatInr(o.totalPaise)}
                  </div>
                </button>
              );
            })
          ) : (
            <div className="empty-box">{t.noOrders}</div>
          )}
        </div>

        {totalPages > 1 ? (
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
        ) : null}
      </div>
    </div>
  );
}
