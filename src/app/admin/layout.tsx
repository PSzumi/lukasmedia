'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/admin/Sidebar';
import { t } from '@/lib/i18n';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function checkSession() {
      try {
        const res = await fetch('/api/auth/session', { signal: controller.signal });
        if (!res.ok) { router.push('/login'); return; }
        const data = await res.json();
        if (data?.role === 'admin') {
          setReady(true);
        } else {
          router.push('/login');
        }
      } catch (e) {
        if ((e as Error).name !== 'AbortError') router.push('/login');
      }
    }
    checkSession();
    return () => controller.abort();
  }, [router]);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-gray-500">{t['loading.generic']}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-100">
      <Sidebar role="admin" />
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
