'use client';

import { useEffect, useState, useCallback } from 'react';
import ContractsTable from '@/components/admin/ContractsTable';

export default function PanelContractsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [salespersonId, setSalespersonId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    fetch('/api/auth/session')
      .then(res => res.json())
      .then(data => {
        if (data.role === 'sales') setSalespersonId(data.id);
      })
      .catch(() => {});
  }, []);

  const loadContracts = useCallback(async () => {
    if (!salespersonId) return;
    setLoading(true);
    const params = new URLSearchParams({ salesperson_id: salespersonId });
    if (statusFilter) params.set('status', statusFilter);

    try {
      const res = await fetch(`/api/contracts?${params}`);
      if (!res.ok) throw new Error('fetch failed');
      const data = await res.json();
      if (Array.isArray(data)) setContracts(data);
    } catch {
      setContracts([]);
    } finally {
      setLoading(false);
    }
  }, [salespersonId, statusFilter]);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Moje umowy</h1>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="">Wszystkie</option>
              <option value="draft">Szkic</option>
              <option value="sent">Wysłana</option>
              <option value="signed">Podpisana</option>
              <option value="cancelled">Anulowana</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Ładowanie...</div>
        ) : (
          <ContractsTable contracts={contracts} showSalesperson={false} />
        )}
      </div>
    </div>
  );
}
