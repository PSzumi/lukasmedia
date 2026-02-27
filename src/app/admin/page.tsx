'use client';

import { useEffect, useState } from 'react';
import StatsCard from '@/components/admin/StatsCard';
import ContractsTable from '@/components/admin/ContractsTable';
import ImportButton from '@/components/admin/ImportButton';

interface Stats {
  total: number;
  draft: number;
  sent: number;
  signed: number;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats>({ total: 0, draft: 0, sent: 0, signed: 0 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [recentContracts, setRecentContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch('/api/contracts', { signal: controller.signal });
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
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <ImportButton />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <StatsCard label="Wszystkie umowy" value={stats.total} />
        <StatsCard label="Szkice" value={stats.draft} />
        <StatsCard label="Wysłane" value={stats.sent} />
        <StatsCard label="Podpisane" value={stats.signed} />
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Ostatnie umowy</h2>
        </div>
        <ContractsTable contracts={recentContracts} />
      </div>
    </div>
  );
}
