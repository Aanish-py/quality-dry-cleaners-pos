import React from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { Lang, UserDto } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';

interface TopbarProps {
  shopName: string;
  lang: Lang;
  user: UserDto;
  online: boolean;
  syncing: boolean;
  pendingSyncCount: number;
  t: Translations;
  onChangeLang: (lang: Lang) => void;
  onOpenPinSwitch: () => void;
  onSyncNow: () => void;
}

export function Topbar({
  shopName,
  lang,
  user,
  online,
  syncing,
  pendingSyncCount,
  t,
  onChangeLang,
  onOpenPinSwitch,
  onSyncNow
}: TopbarProps) {
  const firstName = user.name.split(' ')[0] || user.role;

  return (
    <header className="topbar">
      <div className="brand">
        <PosIcon name="drop" size={22} color="#38BDF8" strokeWidth={2.2} />
        <span className="brand-title">{shopName}</span>
      </div>

      <div className="topbar-right">
        {!online || syncing || pendingSyncCount > 0 ? (
          <button
            type="button"
            className={`sync-badge ${syncing ? 'syncing' : ''}`}
            onClick={onSyncNow}
            disabled={!online || syncing || pendingSyncCount === 0}
            aria-label={syncing ? t.syncing : !online ? t.offline : t.syncPending}
          >
            {syncing
              ? t.syncing
              : !online
                ? `${t.offline}${pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}`
                : `${t.syncPending} (${pendingSyncCount})`}
          </button>
        ) : null}

        <button
          type="button"
          className="staff-pill"
          onClick={onOpenPinSwitch}
          title={`${user.name} (${user.role}) · ${t.switchPin}`}
          aria-label={`${t.switchPin}: ${user.name}`}
        >
          <span
            className={`net-dot ${online ? '' : 'offline'}`}
            aria-label={online ? t.online : t.offline}
          />
          <span className="staff-pill-name">{firstName}</span>
        </button>

        <div className="lang-switch" role="group" aria-label="Language">
          <button
            type="button"
            className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
            onClick={() => onChangeLang('en')}
          >
            EN
          </button>
          <button
            type="button"
            className={`lang-btn ${lang === 'mr' ? 'active' : ''}`}
            onClick={() => onChangeLang('mr')}
          >
            मराठी
          </button>
          <button
            type="button"
            className={`lang-btn ${lang === 'hi' ? 'active' : ''}`}
            onClick={() => onChangeLang('hi')}
          >
            हिंदी
          </button>
        </div>
      </div>
    </header>
  );
}
