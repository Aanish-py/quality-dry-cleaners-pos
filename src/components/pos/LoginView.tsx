'use client';

import React, { useState } from 'react';
import { PosIcon } from '@/components/PosIcons';

interface LoginViewProps {
  onLoggedIn: () => Promise<void>;
}

export function LoginView({ onLoggedIn }: LoginViewProps) {
  const [email, setEmail] = useState('owner@qualitydrycleaners.in');
  const [password, setPassword] = useState('');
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
      <section className="auth-card" aria-label="Sign in">
        <div className="auth-header">
          <PosIcon name="drop" size={24} color="#38BDF8" strokeWidth={2.2} />
          <div>
            <h1 className="auth-title">Quality Dry Cleaners</h1>
            <p className="auth-subtitle">Sangli POS · Staff Sign In</p>
          </div>
        </div>

        <form className="auth-body" onSubmit={handleSubmit}>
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
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="lbl" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              className="inp"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}
