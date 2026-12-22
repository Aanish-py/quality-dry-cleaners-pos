'use client';

import { useState, type CSSProperties } from 'react';
import { BillPaper, BillTerms, type Bill } from './CustomerBill';
import type { PaymentMode } from '@/types/pos';
import { formatInr } from '@/lib/money';

type Props = {
  bill: Bill;
  onClose: () => void;
  onWhatsApp: () => void;
  onPrint: () => void;
  onCollected: () => void;
  onEdit: () => void;
  onCancel: () => void;
  busy?: boolean;
  isCollected?: boolean;
  isCancelled?: boolean;
  canEdit?: boolean;
  canCancel?: boolean;
  balancePaise?: number;
  paidPaise?: number;
  onRecordPayment?: (mode: PaymentMode) => void;
  onMarkUnpaid?: () => void;
};

const FONT = 'var(--font-nunito), Nunito, sans-serif';
const button: CSSProperties = {
  minHeight: 44,
  borderRadius: 12,
  fontFamily: FONT,
  fontWeight: 800,
  fontSize: 13,
  cursor: 'pointer'
};
const plain: CSSProperties = {
  ...button,
  border: '1px solid #c5ceca',
  background: '#fff',
  color: '#17201d'
};

export default function BillPopup({
  bill,
  onClose,
  onWhatsApp,
  onPrint,
  onCollected,
  onEdit,
  onCancel,
  busy = false,
  isCollected = false,
  isCancelled = false,
  canEdit = true,
  canCancel = true,
  balancePaise = 0,
  paidPaise = 0,
  onRecordPayment,
  onMarkUnpaid
}: Props) {
  const [side, setSide] = useState<'bill' | 'terms'>('bill');
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div
      className="bill-popup-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        padding: 16,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(20, 30, 27, 0.6)'
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Bill ${bill.billNo}`}
        style={{
          width: '100%',
          maxWidth: 360,
          maxHeight: '100%',
          overflowY: 'auto',
          boxSizing: 'border-box',
          background: '#fff',
          borderRadius: 18,
          padding: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 8
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              background: '#e8ecea',
              borderRadius: 12,
              padding: 3
            }}
          >
            {(['bill', 'terms'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setSide(id)}
                style={{
                  ...button,
                  minHeight: 38,
                  border: 0,
                  borderRadius: 10,
                  background: side === id ? '#fff' : 'transparent',
                  color: '#17201d'
                }}
              >
                {id === 'bill' ? 'Bill' : 'Terms'}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            style={{
              width: 44,
              height: 44,
              border: 0,
              borderRadius: 22,
              background: '#f2f4f3',
              fontSize: 22,
              color: '#17201d',
              cursor: 'pointer'
            }}
          >
            ×
          </button>
        </div>

        {side === 'bill' ? <BillPaper bill={bill} /> : <BillTerms fontSize={12} />}

        {!isCancelled ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={onWhatsApp}
              style={{
                ...button,
                flexShrink: 0,
                border: 0,
                background: '#0b6b4d',
                color: '#fff'
              }}
            >
              Send on WhatsApp
            </button>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1.4fr 52px',
                gap: 8,
                flexShrink: 0
              }}
            >
              <button type="button" disabled={busy} onClick={onPrint} style={plain}>
                Print
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onCollected}
                style={{
                  ...plain,
                  ...(isCollected
                    ? { background: '#e3f2ec', borderColor: '#0b6b4d', color: '#0b6b4d' }
                    : {})
                }}
              >
                Mark collected
              </button>
              <button
                type="button"
                aria-label="More options"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
                style={plain}
              >
                ⋯
              </button>
            </div>
            {menuOpen && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {canEdit ? (
                    <button type="button" disabled={busy} onClick={onEdit} style={plain}>
                      Edit bill
                    </button>
                  ) : (
                    <span />
                  )}
                  {canCancel ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onCancel}
                      style={{ ...plain, color: '#b3201b' }}
                    >
                      Cancel bill
                    </button>
                  ) : null}
                </div>
                {balancePaise > 0 && onRecordPayment ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 6
                    }}
                  >
                    {(['Cash', 'UPI', 'Card'] as PaymentMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        disabled={busy}
                        onClick={() => onRecordPayment(mode)}
                        style={{
                          ...plain,
                          minHeight: 38,
                          fontSize: 12,
                          background: '#f4f8f6',
                          borderColor: '#98c4b5',
                          color: '#0b6b4d'
                        }}
                      >
                        {mode} {formatInr(balancePaise)}
                      </button>
                    ))}
                  </div>
                ) : null}
                {paidPaise > 0 && onMarkUnpaid ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onMarkUnpaid}
                    style={{ ...plain, minHeight: 38, fontSize: 12 }}
                  >
                    Mark unpaid
                  </button>
                ) : null}
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
