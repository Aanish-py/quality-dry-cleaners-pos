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
        aria-current={view === 'dashboard' ? 'page' : undefined}
        onClick={() => onSelect('dashboard')}
      >
        <PosIcon name="grid" size={20} />
        <span className="nav-label">{t.dashboard}</span>
        <kbd className="nav-kbd">/</kbd>
      </button>

      <button
        type="button"
        className={view === 'orders' ? 'active' : ''}
        aria-current={view === 'orders' ? 'page' : undefined}
        onClick={() => onSelect('orders')}
      >
        <PosIcon name="box" size={20} />
        <span className="nav-label">{t.orders}</span>
      </button>

      <button
        type="button"
        className={`nav-primary-item ${view === 'billing' ? 'active' : ''}`}
        aria-current={view === 'billing' ? 'page' : undefined}
        onClick={() => onSelect('billing')}
      >
        <PosIcon name="receipt" size={20} />
        <span className="nav-label">{t.newBill}</span>
        <kbd className="nav-kbd">F2</kbd>
      </button>

      <button
        type="button"
        className={view === 'labels' ? 'active' : ''}
        aria-current={view === 'labels' ? 'page' : undefined}
        onClick={() => onSelect('labels')}
      >
        <PosIcon name="tag" size={20} />
        <span className="nav-label">{t.labels}</span>
        {pendingTags > 0 ? <span className="nav-badge">{pendingTags}</span> : null}
      </button>

      <button
        type="button"
        className={view === 'settings' ? 'active' : ''}
        aria-current={view === 'settings' ? 'page' : undefined}
        onClick={() => onSelect('settings')}
      >
        <PosIcon name="settings" size={20} />
        <span className="nav-label">{t.settings}</span>
      </button>
    </nav>
  );
}
