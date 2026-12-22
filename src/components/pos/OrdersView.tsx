import React, { useEffect, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { OrderDto, PaymentMode, UserRole } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';
import { formatInr, paiseToRupeesNumber, rupeesToPaise } from '@/lib/money';
import { formatIstDateTime, addDaysToIstIso } from '@/lib/dates';
import { ReceiptBox } from './ReceiptBox';
import { buildWaMeUrl, formatReadyTemplate } from '@/lib/whatsapp/adapter';
import { handleReceiptPhotoAction } from '@/lib/receipt-image';

interface OrdersViewProps {
  orders: OrderDto[];
  todayIst: string;
  unclaimedReminderDays: number;
  isDesktop: boolean;
  openOrderId: string | null;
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
  unclaimedReminderDays,
  isDesktop,
  openOrderId,
  shopName,
  waTpl,
  role,
  t,
  onOpenOrder,
  onRecordPayment,
  onMarkUnpaid,
  onToggleDelivered,
  onEditOrder,
  onCancelOrder,
  onPrintOrder,
  onNotifyOrder,
  onToast
}: OrdersViewProps) {
  const [filter, setFilter] = useState<'active' | 'history' | 'overdue' | 'cancelled'>('active');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);

  const activeOrders = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  const historyOrders = orders.filter((o) => o.status === 'delivered');
  const overdueOrders = activeOrders.filter((o) => o.dueDate < todayIst);
  const unclaimedCutoff = addDaysToIstIso(todayIst, -unclaimedReminderDays);
  const cancelledOrders = orders.filter((o) => o.status === 'cancelled');

  const list =
    filter === 'history'
      ? historyOrders
      : filter === 'overdue'
        ? overdueOrders
        : filter === 'cancelled'
          ? cancelledOrders
          : activeOrders;

  const perPage = isDesktop ? 12 : 9;
  const totalPages = Math.max(1, Math.ceil(list.length / perPage));
  const safePage = page >= totalPages ? 0 : page;
  const pageItems = list.slice(safePage * perPage, (safePage + 1) * perPage);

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

        <div className="orders-grid-3">
          {pageItems.length ? (
            pageItems.map((o) => {
              const isHist = o.status === 'delivered';
              const isCancelled = o.status === 'cancelled';
              const isOverdue = !isHist && !isCancelled && o.dueDate < todayIst;
              const pcs = o.lines.reduce((sum, l) => sum + l.qty, 0);
              return (
                <button
                  key={o.id}
                  type="button"
                  className={`order-tile ${isHist ? 'is-hist' : ''} ${isCancelled ? 'is-cancelled' : ''} ${isOverdue ? 'is-overdue' : ''}`}
                  onClick={() => onOpenOrder(o.id)}
                >
                  <div className="order-tile-top">
                    <span className="order-tile-num">{o.billNumber}</span>
                    {pcs > 0 ? (
                      <span className="order-tile-pcs">
                        {pcs} {pcs === 1 && t.items === 'items' ? 'item' : t.items}
                      </span>
                    ) : null}
                  </div>
                  <span className="order-tile-name">{o.customerName}</span>
                  <div className="order-tile-foot">
                    <span
                      className={`order-tile-amt ${o.paymentStatus !== 'paid' ? 'unpaid' : ''}`}
                    >
                      {formatInr(o.totalPaise)}
                    </span>
                    <span
                      className={`order-tile-due ${
                        isCancelled ? 'cancelled' : isHist ? 'done' : isOverdue ? 'overdue' : ''
                      }`}
                    >
                      {isCancelled ? t.cancelled : isHist ? t.delivered : o.dueNice}
                    </span>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="empty-box">{t.noOrders}</div>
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

      {openOrder ? (
        <OrderDetailModal
          order={openOrder}
          shopName={shopName}
          waTpl={waTpl}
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
          onPrint={() => onPrintOrder(openOrder)}
          onToast={onToast}
          isUnclaimed={
            openOrder.status !== 'delivered' &&
            openOrder.status !== 'cancelled' &&
            openOrder.dueDate <= unclaimedCutoff
          }
          onNotify={(type) => onNotifyOrder(openOrder, type)}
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
  shopName,
  waTpl,
  role,
  busy,
  t,
  onClose,
  onRecordPayment,
  onMarkUnpaid,
  onToggleDelivered,
  onEdit,
  onPrint,
  onToast,
  isUnclaimed,
  onNotify,
  onCancel
}: {
  order: OrderDto;
  shopName: string;
  waTpl: string;
  role: UserRole;
  busy: boolean;
  t: Translations;
  onClose: () => void;
  onRecordPayment: (mode: PaymentMode, amountPaise: number) => Promise<void>;
  onMarkUnpaid: () => Promise<void>;
  onToggleDelivered: () => Promise<void>;
  onEdit: () => void;
  onPrint: () => void;
  onToast?: (msg: string) => void;
  isUnclaimed?: boolean;
  onNotify?: (type: 'ready' | 'unclaimed_reminder') => Promise<void>;
  onCancel: (reason: string) => Promise<void>;
}) {
  const isHist = order.status === 'delivered';
  const isCancelled = order.status === 'cancelled';
  const canCancel = role === 'owner' || role === 'manager';

  const [payRupeesStr, setPayRupeesStr] = useState(() =>
    String(paiseToRupeesNumber(order.balancePaise))
  );
  const [cancelPromptOpen, setCancelPromptOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    setPayRupeesStr(String(paiseToRupeesNumber(order.balancePaise)));
  }, [order.balancePaise, order.id]);

  const waUrl = buildWaMeUrl(order.customerPhone, formatReadyTemplate(waTpl, order, shopName));
  const modeLabel = (m: PaymentMode) => t[m.toLowerCase() as 'cash' | 'upi' | 'card'] || m;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-label={`Bill ${order.billNumber}`}
      >
        <div className="modal-head">
          <h2>
            Bill {order.billNumber}
            {isCancelled ? ` (${t.cancelled})` : ''}
          </h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <PosIcon name="x" size={17} strokeWidth={2.2} />
          </button>
        </div>

        <div className="modal-body">
          {isCancelled && order.cancelReason ? (
            <div className="error-banner">
              {t.cancelled}: {order.cancelReason}
            </div>
          ) : null}

          <ReceiptBox order={order} t={t} />

          {!isCancelled ? (
            <div className="pay-box">
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span className="lbl" style={{ margin: 0 }}>
                  {t.paymentLbl}
                </span>
                <span className={`pay-state ${order.paymentStatus === 'paid' ? 'ok' : 'due'}`}>
                  {order.paymentStatus === 'paid'
                    ? `${t.paid} · ${order.lastPaymentMode ? modeLabel(order.lastPaymentMode) : ''}`
                    : order.paymentStatus === 'partial'
                      ? `${t.partial} · ${t.balanceDue} ${formatInr(order.balancePaise)}`
                      : `${t.unpaid} · ${formatInr(order.balancePaise)}`}
                </span>
              </div>

              {order.payments.length > 0 ? (
                <div className="pay-history-list">
                  {order.payments.map((p) => (
                    <div key={p.id} className="pay-history-row">
                      <span>
                        {p.isRefund ? 'Reversal' : modeLabel(p.mode)} ·{' '}
                        {formatIstDateTime(p.receivedAt)}
                      </span>
                      <span>
                        {p.isRefund ? '−' : '+'}
                        {formatInr(p.amountPaise)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              {order.paymentStatus !== 'paid' ? (
                <>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8
                    }}
                  >
                    <label className="lbl" style={{ margin: 0 }} htmlFor="partial-pay-amt">
                      {t.payAmtLbl}
                    </label>
                    <input
                      id="partial-pay-amt"
                      className="rate-inp"
                      style={{ width: 92 }}
                      type="number"
                      inputMode="numeric"
                      value={payRupeesStr}
                      onChange={(e) => setPayRupeesStr(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {(['Cash', 'UPI', 'Card'] as PaymentMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className="btn-primary"
                        style={{ height: 44, fontSize: 14, padding: '0 6px' }}
                        disabled={busy || rupeesToPaise(Number(payRupeesStr || 0)) <= 0}
                        onClick={() =>
                          onRecordPayment(
                            mode,
                            Math.min(order.balancePaise, rupeesToPaise(Number(payRupeesStr || 0)))
                          )
                        }
                      >
                        {modeLabel(mode)}
                      </button>
                    ))}
                  </div>
                </>
              ) : null}

              {order.paidPaise > 0 ? (
                <button
                  type="button"
                  className="btn-outline"
                  disabled={busy}
                  onClick={onMarkUnpaid}
                >
                  {t.markUnpaid}
                </button>
              ) : null}
            </div>
          ) : null}

          {cancelPromptOpen ? (
            <div className="pay-box" style={{ borderColor: '#FCA5A5' }}>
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
                  onClick={() => onCancel(cancelReason.trim())}
                >
                  {t.cancelBill}
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {!isCancelled ? (
          <div className="modal-foot">
            <div className="row-2">
              {onNotify ? (
                <button
                  type="button"
                  className="btn-wa"
                  disabled={busy}
                  onClick={() => onNotify('ready')}
                >
                  {t.notifyWa}
                </button>
              ) : (
                <a className="btn-wa" href={waUrl} target="_blank" rel="noopener noreferrer">
                  {t.notifyWa}
                </a>
              )}
              <button
                type="button"
                className="btn-outline"
                style={{ height: 48 }}
                onClick={onPrint}
              >
                <PosIcon name="printer" size={17} strokeWidth={2} />
                <span>{t.printBtn}</span>
              </button>
            </div>
            <div className="row-2">
              <button
                type="button"
                className="btn-wa"
                disabled={busy || photoBusy}
                onClick={async () => {
                  setPhotoBusy(true);
                  await handleReceiptPhotoAction('share', order, t, onToast);
                  setPhotoBusy(false);
                }}
              >
                {t.sendBillPhoto}
              </button>
              <button
                type="button"
                className="btn-outline"
                style={{ height: 48 }}
                disabled={busy || photoBusy}
                onClick={async () => {
                  setPhotoBusy(true);
                  await handleReceiptPhotoAction('download', order, t, onToast);
                  setPhotoBusy(false);
                }}
              >
                {t.savePhoto}
              </button>
            </div>
            {isUnclaimed && onNotify ? (
              <button
                type="button"
                className="btn-outline"
                style={{ width: '100%', borderColor: 'var(--amber)', color: 'var(--amber)' }}
                disabled={busy}
                onClick={() => onNotify('unclaimed_reminder')}
              >
                {t.sendReminder}
              </button>
            ) : null}
            <button
              type="button"
              className={isHist ? 'btn-outline' : 'btn-primary'}
              style={{ width: '100%' }}
              disabled={busy}
              onClick={onToggleDelivered}
            >
              {isHist ? t.moveToActive : t.moveToHistory}
            </button>
            <div className="row-2">
              {!isHist ? (
                <button type="button" className="btn-outline" disabled={busy} onClick={onEdit}>
                  {t.editBill}
                </button>
              ) : (
                <span />
              )}
              {canCancel && !cancelPromptOpen ? (
                <button
                  type="button"
                  className="btn-danger"
                  style={{ height: 46, fontSize: 14 }}
                  disabled={busy}
                  onClick={() => setCancelPromptOpen(true)}
                >
                  {t.cancelBill}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
