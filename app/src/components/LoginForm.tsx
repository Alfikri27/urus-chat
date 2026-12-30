'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';

const FIELD =
  'w-full rounded-xl border border-[#D1D5DB] bg-white py-2.5 pl-10 text-base text-[#111827] outline-none transition-colors focus:border-[#16A34A] focus:ring-2 focus:ring-[#DCFCE7]';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        window.location.replace('/');
        return;
      }
      const body = await res.json().catch(() => null);
      setError(body?.error || 'Belum bisa masuk. Coba lagi.');
    } catch {
      setError('Server tidak terjangkau. Periksa koneksi lalu coba lagi.');
    }
    setBusy(false);
  }

  return (
    <main className="flex min-h-dvh w-full items-center justify-center overflow-y-auto bg-[#F3F4F6] px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <img src="/logo-urus-chat.svg" alt="" className="h-14 w-14 rounded-2xl" />
          <h1 className="mt-3 text-xl font-bold text-[#111827]">Urus Chat</h1>
          <p className="mt-1 text-sm text-[#6B7280]">Masuk sebagai pemilik untuk membuka percakapan.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-[#374151]">Email</span>
            <span className="relative block">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="email"
                name="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`${FIELD} pr-3`}
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-[#374151]">Password</span>
            <span className="relative block">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input
                type={visible ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${FIELD} pr-11`}
              />
              <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#16A34A] py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#15803D] disabled:opacity-60"
          >
            {busy ? 'Memeriksa...' : 'Masuk'}
          </button>
        </form>
      </div>
    </main>
  );
}
