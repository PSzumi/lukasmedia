'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { t } from '@/lib/i18n';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get('from');

  const [tab, setTab] = useState<'admin' | 'sales'>('admin');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const body = tab === 'admin'
        ? { type: 'admin', password }
        : { type: 'sales', phone };

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || t['error.auth.loginFailed']);
        return;
      }

      const isSafeRedirect = (path: string) => path.startsWith('/') && !path.startsWith('//');
      const redirect = (from && isSafeRedirect(from)) ? from : (data.redirect || '/');
      router.push(redirect);
    } catch {
      setError(t['error.connection']);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-8">
      <h1 className="text-2xl font-bold text-center mb-6 text-gray-900">
        CT Media Group
      </h1>

      {/* Tabs */}
      <div className="flex mb-6 border-b border-gray-200">
        <button
          type="button"
          onClick={() => { setTab('admin'); setError(''); }}
          className={`flex-1 pb-3 text-sm font-medium border-b-2 transition-colors ${
            tab === 'admin'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          {t['role.admin']}
        </button>
        <button
          type="button"
          onClick={() => { setTab('sales'); setError(''); }}
          className={`flex-1 pb-3 text-sm font-medium border-b-2 transition-colors ${
            tab === 'sales'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          {t['role.sales']}
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {tab === 'admin' ? (
          <div className="mb-4">
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
              {t['label.password']}
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 "
              placeholder={t['placeholder.adminPassword']}
              maxLength={100}
              required
              autoFocus
              autoComplete="current-password"
            />
          </div>
        ) : (
          <div className="mb-4">
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
              {t['label.phone']}
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 "
              placeholder={t['placeholder.phoneExample']}
              maxLength={15}
              required
              autoFocus
              autoComplete="tel"
            />
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-md transition-colors"
        >
          {loading ? t['button.loggingIn'] : t['button.login']}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md">
        <Suspense fallback={<div className="text-center text-gray-500">{t['loading.generic']}</div>}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
