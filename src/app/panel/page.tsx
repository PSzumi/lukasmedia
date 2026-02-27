'use client';

import { useEffect, useState } from 'react';
import StatsCard from '@/components/admin/StatsCard';
import ContractsTable from '@/components/admin/ContractsTable';

interface Stats {
  total: number;
  draft: number;
  sent: number;
  signed: number;
}

export default function PanelDashboard() {
  const [stats, setStats] = useState<Stats>({ total: 0, draft: 0, sent: 0, signed: 0 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [recentContracts, setRecentContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const sessionRes = await fetch('/api/auth/session', { signal: controller.signal });
        const session = await sessionRes.json();
        if (session.role !== 'sales') return;

        const res = await fetch(`/api/contracts?salesperson_id=${session.id}`, { signal: controller.signal });
        if (!res.ok) throw new Error('fetch failed');
        const contracts = await res.json();

        if (Array.isArray(contracts)) {
          setStats({
            total: contracts.length,
            draft: contracts.filter((c: { status: string }) => c.status === 'draft').length,
            sent: contracts.filter((c: { status: string }) => c.status === 'sent').length,
            signed: contracts.filter((c: { status: string }) => c.status === 'signed').length,
          });
          setRecentContracts(contracts.slice(0, 5));
        }
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError('Nie udało się pobrać danych');
      } finally {
        setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, []);

  if (loading) {
    return <p className="text-gray-500">Ładowanie danych...</p>;
  }

  if (error) {
    return <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-700">{error}</div>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-8">Mój panel</h1>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <StatsCard label="Moje umowy" value={stats.total} />
        <StatsCard label="Szkice" value={stats.draft} />
        <StatsCard label="Wysłane" value={stats.sent} />
        <StatsCard label="Podpisane" value={stats.signed} />
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Ostatnie umowy</h2>
        </div>
        <ContractsTable contracts={recentContracts} showSalesperson={false} />
      </div>
    </div>
  );
}
