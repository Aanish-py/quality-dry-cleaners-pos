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
  onOpenCommand: () => void;
  onSyncNow: () => void;
}

const LANG_ORDER: Lang[] = ['en', 'mr', 'hi'];
const LANG_SHORT: Record<Lang, string> = {
  en: 'EN',
  mr: 'मर',
  hi: 'हिं'
};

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
  onOpenCommand,
  onSyncNow
}: TopbarProps) {
  const firstName = user.name.split(' ')[0] || user.role;
  const initial = firstName.charAt(0).toUpperCase() || 'U';
  const nextLang = LANG_ORDER[(LANG_ORDER.indexOf(lang) + 1) % LANG_ORDER.length] ?? 'en';

  return (
    <header className="topbar-wrap">
      <div className="topbar-island">
        <button
          type="button"
          className="staff-pill island-profile-btn"
          onClick={onOpenPinSwitch}
          title={`${user.name} (${user.role}) · ${t.switchPin}`}
          aria-label={`${t.switchPin}: ${user.name}`}
        >
          <span className="island-avatar" aria-hidden="true">
            <span>{initial}</span>
            <span
              className={`net-dot island-net-dot ${online ? '' : 'offline'}`}
              aria-label={online ? t.online : t.offline}
            />
          </span>
          <span className="island-identity">
            <span className="island-greeting">Hi, {firstName}</span>
            <span className="island-shop">{shopName}</span>
          </span>
        </button>

        <div className="topbar-right">
          {!online || syncing || pendingSyncCount > 0 ? (
            <button
              type="button"
              className={`sync-badge island-sync-badge ${syncing ? 'syncing' : ''}`}
              onClick={onSyncNow}
              disabled={!online || syncing || pendingSyncCount === 0}
              aria-label={syncing ? t.syncing : !online ? t.offline : t.syncPending}
            >
              <PosIcon name={!online ? 'wifiOff' : 'sync'} size={14} strokeWidth={2.2} />
              <span>
                {syncing
                  ? t.syncing
                  : !online
                    ? `${t.offline}${pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}`
                    : `${t.syncPending} (${pendingSyncCount})`}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            className="island-circle-btn cmd-trigger"
            onClick={onOpenCommand}
            title="Quick command (Ctrl+K)"
            aria-label="Quick command"
          >
            <PosIcon name="search" size={17} strokeWidth={2.1} />
          </button>

          <button
            type="button"
            className="island-circle-btn island-lang-cycle"
            onClick={() => onChangeLang(nextLang)}
            aria-label="Switch language"
            title="Switch language"
          >
            {LANG_SHORT[lang]}
          </button>

          <div className="lang-switch island-lang-switch" role="group" aria-label="Language">
            <button
              type="button"
              className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
              aria-pressed={lang === 'en'}
              onClick={() => onChangeLang('en')}
            >
              EN
            </button>
            <button
              type="button"
              className={`lang-btn ${lang === 'mr' ? 'active' : ''}`}
              aria-pressed={lang === 'mr'}
              onClick={() => onChangeLang('mr')}
            >
              मराठी
            </button>
            <button
              type="button"
              className={`lang-btn ${lang === 'hi' ? 'active' : ''}`}
              aria-pressed={lang === 'hi'}
              onClick={() => onChangeLang('hi')}
            >
              हिंदी
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
