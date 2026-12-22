import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PosIcon } from '@/components/PosIcons';
import type { OrderDto, PaymentMode, ShopDto, UserRole } from '@/types/pos';
import { TT, type Translations } from '@/lib/i18n/translations';
import { formatInr, paiseToRupeesNumber } from '@/lib/money';
import { groupByIstDate } from '@/lib/dates';
import { useHoldPress } from '@/lib/useHoldPress';
import { shareCustomerBillToWhatsApp } from '@/lib/receipt-image';
import CustomerBill, { type Bill } from './CustomerBill';
import BillPopup from './BillPopup';

function formatDmyDate(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso ?? '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

interface OrdersViewProps {
  orders: OrderDto[];
  todayIst: string;
  unclaimedReminderDays: number;
  isDesktop: boolean;
  openOrderId: string | null;
  shop?: ShopDto;
  shopName: string;
  waTpl: string;
  role: UserRole;
  t: Translations;
  onOpenOrder: (orderId: string | null) => void;
  onRecordPayment: (orderId: string, mode: PaymentMode, amountPaise: number) => Promise<void>;
  onMarkUnpaid: (orderId: string) => Promise<void>;
  onToggleDelivered: (orderId: string, nextStatus: 'received' | 'delivered') => Promise<void>;
  onEditOrder: (order: OrderDto) => void;
  onCancelOrder: (orderId: string, reason: string) => Promise<void>;
  onPrintOrder: (order: OrderDto) => void;
  onNotifyOrder: (order: OrderDto, type: 'ready' | 'unclaimed_reminder') => Promise<void>;
  onToast?: (msg: string) => void;
}

export function OrdersView({
  orders,
  todayIst,
  isDesktop,
  openOrderId,
  shop,
  shopName,
  role,
  t,
  onOpenOrder,
  onRecordPayment,
  onMarkUnpaid,
  onToggleDelivered,
  onEditOrder,
  onCancelOrder,
  onToast
}: OrdersViewProps) {
  const [filter, setFilter] = useState<'active' | 'history' | 'overdue' | 'cancelled'>('active');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const holdPress = useHoldPress();

  const activeOrders = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  const historyOrders = orders.filter((o) => o.status === 'delivered');
  const overdueOrders = activeOrders.filter((o) => o.dueDate < todayIst);
  const cancelledOrders = orders.filter((o) => o.status === 'cancelled');

  const rawList =
    filter === 'history'
      ? historyOrders
      : filter === 'overdue'
        ? overdueOrders
        : filter === 'cancelled'
          ? cancelledOrders
          : activeOrders;

  const q = search.trim().toLowerCase();
  const list = q
    ? rawList.filter(
        (o) =>
          o.billNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.includes(q)
      )
    : rawList;

  const perPage = isDesktop ? 12 : 9;
  const totalPages = Math.max(1, Math.ceil(list.length / perPage));
  const safePage = page >= totalPages ? 0 : page;
  const pageItems = list.slice(safePage * perPage, (safePage + 1) * perPage);

  const groupedActive =
    filter === 'active'
      ? groupByIstDate(pageItems, (o) => o.businessDate, todayIst, {
          today: t.todayLbl,
          yesterday: t.yesterdayLbl,
          older: t.olderDatesLbl
        })
      : [{ key: 'all', label: '', items: pageItems }];

  const openOrder = openOrderId ? (orders.find((o) => o.id === openOrderId) ?? null) : null;

  return (
    <div className="view">
      <div className="view-pad">
        <div className="seg-toggle seg-orders" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'active'}
            className={`seg-btn ${filter === 'active' ? 'active' : ''}`}
            onClick={() => {
              setFilter('active');
              setPage(0);
            }}
          >
            {t.activeOrders} ({activeOrders.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'history'}
            className={`seg-btn ${filter === 'history' ? 'active' : ''}`}
            onClick={() => {
              setFilter('history');
              setPage(0);
            }}
          >
            {t.history} ({historyOrders.length})
          </button>
          {overdueOrders.length > 0 ? (
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'overdue'}
              className={`seg-btn ${filter === 'overdue' ? 'active' : ''}`}
              style={{ padding: '0 10px', fontSize: 13 }}
              onClick={() => {
                setFilter('overdue');
                setPage(0);
              }}
            >
              {t.overdue} ({overdueOrders.length})
            </button>
          ) : null}
          {cancelledOrders.length > 0 ? (
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'cancelled'}
              className={`seg-btn ${filter === 'cancelled' ? 'active' : ''}`}
              style={{ padding: '0 10px', fontSize: 13 }}
              onClick={() => {
                setFilter('cancelled');
                setPage(0);
              }}
            >
              {t.cancelled} ({cancelledOrders.length})
            </button>
          ) : null}
        </div>

        <div className="orders-toolbar">
          <div className="search-wrap">
            <span className="search-icon" aria-hidden="true">
              <PosIcon name="search" size={17} />
            </span>
            <input
              id="orders-search"
              className="search-inp"
              type="search"
              placeholder={t.searchOrdersPh}
              aria-label={t.searchOrdersPh}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
        </div>

        {pageItems.length ? (
          <div className="date-groups-stack">
            {groupedActive.map((grp) => (
              <section key={grp.key} className="date-section">
                {grp.label ? (
                  <div className="date-separator">
                    <span className="date-sep-label">{grp.label}</span>
                    <span className="date-sep-line" aria-hidden="true" />
                    <span className="date-sep-count">{grp.items.length}</span>
                  </div>
                ) : null}
                <div className="orders-grid-3">
                  {grp.items.map((o) => {
                    const isHist = o.status === 'delivered';
                    const isCancelled = o.status === 'cancelled';
                    const isOverdue = !isHist && !isCancelled && o.dueDate < todayIst;
                    const pcs = o.lines.reduce((sum, l) => sum + l.qty, 0);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        className={`order-tile order-box ${isHist ? 'is-hist' : ''} ${isCancelled ? 'is-cancelled' : ''} ${isOverdue ? 'is-overdue' : ''}`}
                        {...holdPress.getHandlers(() => onOpenOrder(o.id))}
                      >
                        <span className="order-box-hole" aria-hidden="true" />
                        <span className="order-tile-num">{o.billNumber}</span>
                        <span className="order-tile-name">{o.customerName}</span>
                        <div className="order-box-meta">
                          <span
                            className={`order-tile-amt ${o.paymentStatus !== 'paid' ? 'unpaid' : ''}`}
                          >
                            {formatInr(o.totalPaise)}
                          </span>
                          {pcs > 0 ? (
                            <span className="order-tile-pcs">
                              {pcs} {pcs === 1 && t.items === 'items' ? 'item' : t.items}
                            </span>
                          ) : null}
                        </div>
                        <span
                          className={`order-tile-due ${
                            isCancelled ? 'cancelled' : isHist ? 'done' : isOverdue ? 'overdue' : ''
                          }`}
                        >
                          {isCancelled ? t.cancelled : isHist ? t.paid : o.dueNice}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="orders-grid-3">
            <div className="empty-box">{t.noOrders}</div>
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

      {openOrder ? (
        <OrderDetailModal
          order={openOrder}
          shop={shop}
          shopName={shopName}
          role={role}
          busy={busy}
          t={t}
          onClose={() => onOpenOrder(null)}
          onRecordPayment={async (mode, amountPaise) => {
            setBusy(true);
            try {
              await onRecordPayment(openOrder.id, mode, amountPaise);
            } finally {
              setBusy(false);
            }
          }}
          onMarkUnpaid={async () => {
            setBusy(true);
            try {
              await onMarkUnpaid(openOrder.id);
            } finally {
              setBusy(false);
            }
          }}
          onToggleDelivered={async () => {
            setBusy(true);
            try {
              const next = openOrder.status === 'delivered' ? 'received' : 'delivered';
              await onToggleDelivered(openOrder.id, next);
              onOpenOrder(null);
            } finally {
              setBusy(false);
            }
          }}
          onEdit={() => onEditOrder(openOrder)}
          onToast={onToast}
          onCancel={async (reason) => {
            setBusy(true);
            try {
              await onCancelOrder(openOrder.id, reason);
              onOpenOrder(null);
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}
    </div>
  );
}

export function OrderDetailModal({
  order,
  shop,
  shopName,
  role,
  busy,
  t,
  onClose,
  onRecordPayment,
  onMarkUnpaid,
  onToggleDelivered,
  onEdit,
  onToast,
  onCancel
}: {
  order: OrderDto;
  shop?: ShopDto;
  shopName: string;
  role: UserRole;
  busy: boolean;
  t: Translations;
  onClose: () => void;
  onRecordPayment: (mode: PaymentMode, amountPaise: number) => Promise<void>;
  onMarkUnpaid: () => Promise<void>;
  onToggleDelivered: () => Promise<void>;
  onEdit: () => void;
  onToast?: (msg: string) => void;
  onCancel: (reason: string) => Promise<void>;
}) {
  const isHist = order.status === 'delivered';
  const isCancelled = order.status === 'cancelled';
  const canCancel = role === 'owner' || role === 'manager';

  const [cancelPromptOpen, setCancelPromptOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  const customerBillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const bill: Bill = {
    billNo: order.billNumber,
    customerName: order.customerName,
    date: formatDmyDate(order.businessDate),
    readyDate: formatDmyDate(order.dueDate),
    items: order.lines.map((l) => ({
      qty: l.qty,
      name: l.garmentName,
      service: l.serviceName || l.serviceCode,
      rate: paiseToRupeesNumber(l.ratePaise)
    })),
    status:
      order.paymentStatus === 'paid'
        ? 'PAID'
        : order.paymentStatus === 'partial'
          ? 'PARTIAL'
          : 'UNPAID',
    totalAmount: paiseToRupeesNumber(order.totalPaise),
    shopName: shop?.name || order.shopSnap.name || shopName,
    shopAddress: shop?.address || order.shopSnap.address,
    shopPhone: shop?.phone || order.shopSnap.phone
  };

  function handlePrintCustomerBill() {
    document.body.classList.add('qdc-printing-customer-bill');
    const cleanup = () => {
      document.body.classList.remove('qdc-printing-customer-bill');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1200);
  }

  return (
    <>
      <BillPopup
        bill={bill}
        busy={busy || photoBusy}
        isCollected={isHist}
        isCancelled={isCancelled}
        canEdit={!isHist}
        canCancel={canCancel}
        balancePaise={order.balancePaise}
        paidPaise={order.paidPaise}
        onClose={onClose}
        onWhatsApp={async () => {
          if (!customerBillRef.current) return;
          setPhotoBusy(true);
          try {
            await shareCustomerBillToWhatsApp(customerBillRef.current, order, TT.en, onToast);
          } finally {
            setPhotoBusy(false);
          }
        }}
        onPrint={handlePrintCustomerBill}
        onCollected={() => void onToggleDelivered()}
        onEdit={onEdit}
        onCancel={() => setCancelPromptOpen(true)}
        onRecordPayment={(mode) => void onRecordPayment(mode, order.balancePaise)}
        onMarkUnpaid={() => void onMarkUnpaid()}
      />

      {cancelPromptOpen && !isCancelled ? (
        <div
          className="modal-backdrop"
          style={{ zIndex: 120 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setCancelPromptOpen(false);
              setCancelReason('');
            }
          }}
        >
          <div className="modal-box" role="dialog" aria-modal="true" aria-label={t.cancelBill}>
            <div className="modal-head">
              <h2>
                {t.cancelBill} · {order.billNumber}
              </h2>
              <button
                type="button"
                className="close-btn"
                aria-label="Close"
                onClick={() => {
                  setCancelPromptOpen(false);
                  setCancelReason('');
                }}
              >
                <PosIcon name="x" size={17} strokeWidth={2.2} />
              </button>
            </div>
            <div className="modal-body">
              <label className="lbl" style={{ color: 'var(--red)' }}>
                {t.cancelReasonPh}
              </label>
              <input
                className="inp"
                type="text"
                placeholder={t.cancelReasonPh}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="modal-foot">
              <div className="row-2">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => {
                    setCancelPromptOpen(false);
                    setCancelReason('');
                  }}
                >
                  {t.prev}
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  style={{ height: 46 }}
                  disabled={busy || cancelReason.trim().length < 3}
                  onClick={() => void onCancel(cancelReason.trim())}
                >
                  {t.cancelBill}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {mounted
        ? createPortal(
            <div id="qdc-customer-bill-print-root" ref={customerBillRef} aria-hidden="true">
              <CustomerBill bill={bill} />
            </div>,
            document.body
          )
        : null}
    </>
  );
}
