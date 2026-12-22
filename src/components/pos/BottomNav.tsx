import React from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { NavView } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';

interface BottomNavProps {
  view: NavView;
  pendingTags: number;
  t: Translations;
  onSelect: (view: NavView) => void;
}

export function BottomNav({ view, pendingTags, t, onSelect }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <button
        type="button"
        className={view === 'dashboard' ? 'active' : ''}
        onClick={() => onSelect('dashboard')}
      >
        <PosIcon name="grid" size={21} />
        <span>{t.dashboard}</span>
      </button>

      <button
        type="button"
        className={view === 'orders' ? 'active' : ''}
        onClick={() => onSelect('orders')}
      >
        <PosIcon name="box" size={21} />
        <span>{t.orders}</span>
      </button>

      <button
        type="button"
        className={view === 'billing' ? 'active' : ''}
        onClick={() => onSelect('billing')}
      >
        <PosIcon name="receipt" size={21} />
        <span>{t.newBill}</span>
      </button>

      <button
        type="button"
        className={view === 'labels' ? 'active' : ''}
        onClick={() => onSelect('labels')}
      >
        <PosIcon name="tag" size={21} />
        <span>{t.labels}</span>
        {pendingTags > 0 ? <span className="nav-badge">{pendingTags}</span> : null}
      </button>

      <button
        type="button"
        className={view === 'settings' ? 'active' : ''}
        onClick={() => onSelect('settings')}
      >
        <PosIcon name="settings" size={21} />
        <span>{t.settings}</span>
      </button>
    </nav>
  );
}
