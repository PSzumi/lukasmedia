'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/admin/Sidebar';
import { t } from '@/lib/i18n';

interface SalesSession {
  role: 'sales';
  id: string;
  name: string;
  phone: string;
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<SalesSession | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function checkSession() {
      try {
        const res = await fetch('/api/auth/session', { signal: controller.signal });
        if (!res.ok) { router.push('/login'); return; }
        const data = await res.json();
        if (data?.role === 'sales') {
          setSession(data as SalesSession);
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

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-gray-500">{t['loading.generic']}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-100">
      <Sidebar role="sales" userName={session.name} />
      <main className="flex-1 p-8">
        {children}
      </main>
    </div>
  );
}
