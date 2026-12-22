'use client';

import React, { useState } from 'react';
import { PosIcon } from '@/components/PosIcons';

interface LoginViewProps {
  onLoggedIn: () => Promise<void>;
}

export function LoginView({ onLoggedIn }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
      } else {
        setPassword('');
        await onLoggedIn();
      }
    } catch {
      setError('Network error while signing in');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-shell" aria-label="Sign in">
        <div className="auth-showcase">
          <div className="auth-brand-row">
            <span className="auth-brand-mark" aria-hidden="true">
              <PosIcon name="drop" size={24} color="#34D399" strokeWidth={2.2} />
            </span>
            <div>
              <h1 className="auth-title">Quality Dry Cleaners</h1>
              <p className="auth-subtitle">Sangli Counter Workspace</p>
            </div>
          </div>

          <div className="auth-highlights">
            <div className="auth-highlight-item">
              <span className="auth-highlight-icon" aria-hidden="true">
                <PosIcon name="receipt" size={18} color="#34D399" />
              </span>
              <div>
                <strong>Rapid Counter Billing</strong>
                <span>Tailored for laptop, tablet &amp; phone with offline sync</span>
              </div>
            </div>
            <div className="auth-highlight-item">
              <span className="auth-highlight-icon auth-highlight-icon-red" aria-hidden="true">
                <PosIcon name="tag" size={18} color="#F87171" />
              </span>
              <div>
                <strong>Garment Tagging &amp; Tracking</strong>
                <span>Rack labels, due dates, partial payments &amp; WhatsApp alerts</span>
              </div>
            </div>
            <div className="auth-highlight-item">
              <span className="auth-highlight-icon" aria-hidden="true">
                <PosIcon name="printer" size={18} color="#34D399" />
              </span>
              <div>
                <strong>Thermal, A4 &amp; Sticker Print</strong>
                <span>58mm, 80mm, A4 GST invoices, and QR garment tags</span>
              </div>
            </div>
          </div>
        </div>

        <form className="auth-form-panel" onSubmit={handleSubmit}>
          <div className="auth-form-head">
            <h2>Staff Sign In</h2>
            <p>Sign in with your counter account to start billing</p>
          </div>

          {error ? (
            <div className="error-banner" role="alert">
              {error}
            </div>
          ) : null}

          <div>
            <label className="lbl" htmlFor="login-email">
              Email
            </label>
            <input
              id="login-email"
              className="inp"
              type="email"
              autoComplete="email"
              placeholder="staff@qualitydrycleaners.in"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="lbl" htmlFor="login-password">
              Password
            </label>
            <div className="pw-wrap">
              <input
                id="login-password"
                className="inp"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="pw-toggle"
                aria-label={showPassword ? 'Hide input' : 'Show input'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
              >
                <PosIcon name={showPassword ? 'eyeOff' : 'eye'} size={18} />
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary auth-submit-btn" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}
