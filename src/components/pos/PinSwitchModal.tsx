import React, { useState } from 'react';
import { PosIcon } from '@/components/PosIcons';
import type { UserDto } from '@/types/pos';
import type { Translations } from '@/lib/i18n/translations';

interface PinSwitchModalProps {
  open: boolean;
  user: UserDto;
  csrfToken: string;
  t: Translations;
  onClose: () => void;
  onSwitched: (user: UserDto, csrfToken: string) => void;
  onSignedOut: () => void;
}

export function PinSwitchModal({
  open,
  user,
  csrfToken,
  t,
  onClose,
  onSwitched,
  onSignedOut
}: PinSwitchModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/v1/auth/pin-switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken
        },
        body: JSON.stringify({ pin })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'PIN switch failed');
      } else {
        setPin('');
        onSwitched(data.user, data.csrfToken);
        onClose();
      }
    } catch {
      setError('Network error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    try {
      await fetch('/api/v1/auth/logout', {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken }
      });
      onSignedOut();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box" role="dialog" aria-modal="true" aria-label={t.switchPin}>
        <div className="modal-head">
          <h2>{t.switchPin}</h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <PosIcon name="x" size={17} strokeWidth={2.2} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handlePinSubmit}>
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
              <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--navy)' }}>{user.name}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{user.email}</div>
            </div>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                background: 'var(--accent-soft)',
                color: 'var(--accent-dark)',
                fontSize: 11.5,
                fontWeight: 600,
                textTransform: 'uppercase'
              }}
            >
              {user.role}
            </span>
          </div>

          {error ? (
            <div className="error-banner" role="alert">
              {error}
            </div>
          ) : null}

          <div>
            <label className="lbl" htmlFor="pin-switch-input">
              {t.enterPin}
            </label>
            <input
              id="pin-switch-input"
              className="inp"
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              placeholder="••••"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>

          <button type="submit" className="btn-primary" disabled={busy || pin.length < 4}>
            {t.switchPin}
          </button>
        </form>

        <div className="modal-foot">
          <button type="button" className="btn-danger" onClick={handleSignOut} disabled={busy}>
            {t.signOut}
          </button>
        </div>
      </div>
    </div>
  );
}
