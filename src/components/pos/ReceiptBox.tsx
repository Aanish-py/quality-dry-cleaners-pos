import React from 'react';
import type { OrderDto } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';
import { formatInr } from '@/lib/money';

export function ReceiptBox({ order, t }: { order: OrderDto; t: Translations }) {
  const hasBreak = order.expressSurchargePaise > 0 || order.discountPaise > 0 || order.gstPaise > 0;

  const paymentSummary = (() => {
    if (order.paymentStatus === 'paid') {
      const modeKey = (order.lastPaymentMode || 'Cash').toLowerCase() as 'cash' | 'upi' | 'card';
      return `${t.paid} · ${t[modeKey] || order.lastPaymentMode || ''}`;
    }
    if (order.paymentStatus === 'partial') {
      return `${t.partial} · ${formatInr(order.paidPaise)} / ${formatInr(order.totalPaise)}`;
    }
    return t.postpaidNote;
  })();

  return (
    <div className="receipt-box">
      <div className="receipt-head">
        <strong>{order.shopSnap.name}</strong>
        {order.shopSnap.address ? (
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>{order.shopSnap.address}</div>
        ) : null}
        {order.shopSnap.phone ? (
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>{order.shopSnap.phone}</div>
        ) : null}
        {order.shopSnap.gstin ? (
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>GSTIN: {order.shopSnap.gstin}</div>
        ) : null}
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            color: 'var(--navy)',
            marginTop: 2
          }}
        >
          Bill {order.billNumber} · {order.createdNice}
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
          {order.customerName}
          {order.customerPhone ? ` · ${order.customerPhone}` : ''}
        </div>
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--green-dark)',
            marginTop: 2
          }}
        >
          {t.readyBy}: {order.dueNice}
        </div>
      </div>

      {order.lines.map((l) => (
        <div key={l.id} className="receipt-row">
          <div>
            <div style={{ fontWeight: 600, color: 'var(--navy)' }}>{l.garmentName}</div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
              {l.serviceName} · {l.qty} × {formatInr(l.ratePaise)}
            </div>
          </div>
          <span
            style={{
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {formatInr(l.lineTotalPaise)}
          </span>
        </div>
      ))}

      {hasBreak ? (
        <>
          <div className="receipt-row" style={{ color: 'var(--muted)' }}>
            <span>{t.subtotal}</span>
            <span>{formatInr(order.subtotalPaise)}</span>
          </div>
          {order.expressSurchargePaise > 0 ? (
            <div className="receipt-row" style={{ color: 'var(--muted)' }}>
              <span>{t.express}</span>
              <span>+{formatInr(order.expressSurchargePaise)}</span>
            </div>
          ) : null}
          {order.discountPaise > 0 ? (
            <div className="receipt-row" style={{ color: 'var(--muted)' }}>
              <span>{t.discount}</span>
              <span>−{formatInr(order.discountPaise)}</span>
            </div>
          ) : null}
          {order.gstPaise > 0 ? (
            <div className="receipt-row" style={{ color: 'var(--muted)' }}>
              <span>GST {Math.round(order.gstRateBps / 100)}%</span>
              <span>+{formatInr(order.gstPaise)}</span>
            </div>
          ) : null}
        </>
      ) : null}

      <div className="receipt-total-row">
        <span>{t.total}</span>
        <span>{formatInr(order.totalPaise)}</span>
      </div>

      <div
        style={{
          textAlign: 'center',
          fontSize: 11.5,
          fontWeight: 600,
          color: 'var(--muted)'
        }}
      >
        {paymentSummary}
      </div>

      {order.shopSnap.footer ? (
        <div
          style={{
            textAlign: 'center',
            fontSize: 11.5,
            color: 'var(--muted)',
            whiteSpace: 'pre-line'
          }}
        >
          {order.shopSnap.footer}
        </div>
      ) : null}
    </div>
  );
}
