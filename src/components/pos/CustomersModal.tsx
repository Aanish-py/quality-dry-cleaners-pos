import React, { useCallback, useEffect, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { OrderDto } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';
import { formatInr } from '@/lib/money';

interface CustomerSummary {
  id: string;
  name: string;
  phone: string;
  notes: string;
  orderCount: number;
  totalSpentPaise: number;
  duesPaise: number;
}

interface CustomersModalProps {
  open: boolean;
  csrfToken: string;
  t: Translations;
  onClose: () => void;
  onOpenOrder: (orderId: string) => void;
  onToast: (msg: string) => void;
}

export function CustomersModal({
  open,
  csrfToken,
  t,
  onClose,
  onOpenOrder,
  onToast
}: CustomersModalProps) {
  const [query, setQuery] = useState('');
  const [duesOnly, setDuesOnly] = useState(false);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<{
    customer: CustomerSummary;
    orders: OrderDto[];
  } | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (duesOnly) params.set('duesOnly', 'true');
      const res = await fetch(`/api/v1/customers?${params.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setCustomers(json.customers || []);
      }
    } finally {
      setLoading(false);
    }
  }, [query, duesOnly]);

  useEffect(() => {
    if (open) {
      void loadCustomers();
    } else {
      setSelected(null);
    }
  }, [open, loadCustomers]);

  async function openCustomerDetail(id: string) {
    const res = await fetch(`/api/v1/customers/${id}`, { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      setSelected({ customer: json.customer, orders: json.orders || [] });
      setNotesDraft(json.customer.notes || '');
    }
  }

  async function saveNotes() {
    if (!selected) return;
    const res = await fetch(`/api/v1/customers/${selected.customer.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': csrfToken
      },
      body: JSON.stringify({ notes: notesDraft })
    });
    if (res.ok) {
      onToast(t.settingsSaved);
      setSelected((prev) =>
        prev ? { ...prev, customer: { ...prev.customer, notes: notesDraft } } : null
      );
      void loadCustomers();
    }
  }

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-box"
        style={{ maxWidth: 520 }}
        role="dialog"
        aria-modal="true"
        aria-label={t.customersBtn}
      >
        <div className="modal-head">
          <h2>{selected ? selected.customer.name : t.customersBtn}</h2>
          <button
            type="button"
            className="close-btn"
            onClick={() => (selected ? setSelected(null) : onClose())}
            aria-label="Close"
          >
            <PosIcon name={selected ? 'arrowLeft' : 'x'} size={17} strokeWidth={2.2} />
          </button>
        </div>

        <div className="modal-body">
          {selected ? (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'var(--bg)',
                  padding: '10px 12px',
                  borderRadius: 12
                }}
              >
                <div>
                  <div
                    style={{ fontWeight: 700, fontSize: 15, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {selected.customer.phone}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {selected.customer.orderCount} {t.ordersCountLbl} ·{' '}
                    {formatInr(selected.customer.totalSpentPaise)}
                  </div>
                </div>
                <span className={`pay-state ${selected.customer.duesPaise > 0 ? 'due' : 'ok'}`}>
                  {selected.customer.duesPaise > 0
                    ? `${t.balanceDue}: ${formatInr(selected.customer.duesPaise)}`
                    : t.paid}
                </span>
              </div>

              <div>
                <label className="lbl">{t.notesLbl}</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="inp"
                    type="text"
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ flexShrink: 0 }}
                    onClick={saveNotes}
                  >
                    {t.save}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {selected.orders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className="dash-row"
                    onClick={() => {
                      onClose();
                      onOpenOrder(o.id);
                    }}
                  >
                    <span className="dash-token">{o.billNumber}</span>
                    <div className="dash-info">
                      <div className="dash-name">
                        {o.createdNice} · {o.status}
                      </div>
                      <div className="dash-sub">
                        {o.paymentStatus === 'paid'
                          ? t.paid
                          : `${t.balanceDue}: ${formatInr(o.balancePaise)}`}
                      </div>
                    </div>
                    <div className={`dash-amt ${o.paymentStatus !== 'paid' ? 'unpaid' : ''}`}>
                      {formatInr(o.totalPaise)}
                    </div>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 8, width: '100%', minWidth: 0 }}>
                <input
                  className="search-inp"
                  style={{ flex: 1, minWidth: 0, width: 'auto' }}
                  type="search"
                  placeholder={t.searchPh}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button
                  type="button"
                  className={`chip-toggle ${duesOnly ? 'on' : ''}`}
                  style={{ height: 44, flexShrink: 0, whiteSpace: 'nowrap' }}
                  onClick={() => setDuesOnly((v) => !v)}
                >
                  {t.duesOnly}
                </button>
              </div>

              {loading ? (
                <div className="hint" style={{ textAlign: 'center' }}>
                  Loading...
                </div>
              ) : customers.length === 0 ? (
                <div className="empty-box" style={{ minHeight: 110 }}>
                  {t.noOrders}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="dash-row"
                      onClick={() => openCustomerDetail(c.id)}
                    >
                      <div className="dash-info">
                        <div className="dash-name">{c.name}</div>
                        <div className="dash-sub">
                          {c.phone} · {c.orderCount} {t.ordersCountLbl}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div
                          className={`dash-amt ${c.duesPaise > 0 ? 'unpaid' : ''}`}
                          style={{ fontSize: 15 }}
                        >
                          {c.duesPaise > 0
                            ? `${t.balanceDue} ${formatInr(c.duesPaise)}`
                            : formatInr(c.totalSpentPaise)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
