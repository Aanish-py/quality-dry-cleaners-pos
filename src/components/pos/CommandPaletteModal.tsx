'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { NavView, OrderDto } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';
import { formatInr } from '@/lib/money';

interface CommandPaletteModalProps {
  open: boolean;
  orders: OrderDto[];
  canViewReports: boolean;
  t: Translations;
  onClose: () => void;
  onSelectView: (view: NavView) => void;
  onOpenOrder: (orderId: string) => void;
  onOpenCustomers: () => void;
  onOpenReports: () => void;
  onOpenPinSwitch: () => void;
}

export function CommandPaletteModal({
  open,
  orders,
  canViewReports,
  t,
  onClose,
  onSelectView,
  onOpenOrder,
  onOpenCustomers,
  onOpenReports,
  onOpenPinSwitch
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo(() => {
    const base = [
      {
        id: 'act-billing',
        label: t.newBill,
        hint: 'F2',
        icon: 'receipt',
        run: () => onSelectView('billing')
      },
      {
        id: 'act-dashboard',
        label: t.dashboard,
        hint: '/',
        icon: 'grid',
        run: () => onSelectView('dashboard')
      },
      {
        id: 'act-orders',
        label: t.orders,
        hint: 'View',
        icon: 'box',
        run: () => onSelectView('orders')
      },
      {
        id: 'act-labels',
        label: t.labels,
        hint: 'Tags',
        icon: 'tag',
        run: () => onSelectView('labels')
      },
      {
        id: 'act-customers',
        label: t.customersBtn,
        hint: 'Modal',
        icon: 'users',
        run: () => onOpenCustomers()
      },
      ...(canViewReports
        ? [
            {
              id: 'act-reports',
              label: t.reportsBtn,
              hint: 'Modal',
              icon: 'chart',
              run: () => onOpenReports()
            }
          ]
        : []),
      {
        id: 'act-settings',
        label: t.settings,
        hint: 'Config',
        icon: 'settings',
        run: () => onSelectView('settings')
      },
      {
        id: 'act-pin',
        label: t.switchPin,
        hint: 'PIN',
        icon: 'shield',
        run: () => onOpenPinSwitch()
      }
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((a) => a.label.toLowerCase().includes(q));
  }, [query, t, canViewReports, onSelectView, onOpenCustomers, onOpenReports, onOpenPinSwitch]);

  const matchedOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    const active = orders.filter((o) => o.status !== 'cancelled');
    if (!q) return active.slice(0, 4);
    return active
      .filter(
        (o) =>
          o.billNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.includes(q)
      )
      .slice(0, 6);
  }, [orders, query]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop cmd-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box cmd-box" role="dialog" aria-modal="true" aria-label="Quick command">
        <div className="cmd-search-bar">
          <PosIcon name="search" size={18} color="var(--color-primary)" />
          <input
            ref={inputRef}
            className="cmd-input"
            type="search"
            placeholder={`${t.searchPh} (${t.newBill}, ${t.orders}, ${t.customersBtn})`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'Enter') {
                if (matchedOrders.length > 0 && query.trim().length > 0) {
                  e.preventDefault();
                  onClose();
                  onOpenOrder(matchedOrders[0]!.id);
                } else if (actions.length > 0) {
                  e.preventDefault();
                  onClose();
                  actions[0]!.run();
                }
              }
            }}
          />
          <kbd className="cmd-esc">ESC</kbd>
        </div>

        <div className="cmd-body">
          {actions.length > 0 ? (
            <div className="cmd-group">
              <div className="cmd-group-title">Quick Navigation</div>
              {actions.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onClose();
                    a.run();
                  }}
                >
                  <span className="cmd-item-left">
                    <span className="cmd-item-icon">
                      <PosIcon name={a.icon} size={16} />
                    </span>
                    <span>{a.label}</span>
                  </span>
                  <kbd className="cmd-kbd">{a.hint}</kbd>
                </button>
              ))}
            </div>
          ) : null}

          {matchedOrders.length > 0 ? (
            <div className="cmd-group">
              <div className="cmd-group-title">{t.orders}</div>
              {matchedOrders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onClose();
                    onOpenOrder(o.id);
                  }}
                >
                  <span className="cmd-item-left">
                    <span className="cmd-bill-pill">{o.billNumber}</span>
                    <span className="cmd-order-cust">{o.customerName}</span>
                  </span>
                  <span className="cmd-order-amt">{formatInr(o.totalPaise)}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
