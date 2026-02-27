'use client';

import { useEffect, useState, useCallback } from 'react';
import ContractsTable from '@/components/admin/ContractsTable';

interface Salesperson {
  id: string;
  name: string;
}

export default function AdminContractsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [contracts, setContracts] = useState<any[]>([]);
  const [salespeople, setSalespeople] = useState<Salesperson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [salespersonFilter, setSalespersonFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const loadContracts = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (salespersonFilter) params.set('salesperson_id', salespersonFilter);
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);

    try {
      const res = await fetch(`/api/contracts?${params}`);
      if (!res.ok) throw new Error('fetch failed');
      const data = await res.json();
      if (Array.isArray(data)) setContracts(data);
      setError('');
    } catch {
      setError('Nie udało się pobrać umów');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, salespersonFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  useEffect(() => {
    fetch('/api/salespeople')
      .then(res => res.json())
      .then(data => { if (Array.isArray(data)) setSalespeople(data); })
      .catch(() => {});
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Umowy</h1>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex flex-wrap gap-4">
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

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Handlowiec</label>
            <select
              value={salespersonFilter}
              onChange={e => setSalespersonFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="">Wszyscy</option>
              {salespeople.map(sp => (
                <option key={sp.id} value={sp.id}>{sp.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Data od</label>
            <input
              type="date"
              value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Data do</label>
            <input
              type="date"
              value={dateTo}
              onChange={e => setDateTo(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Ładowanie...</div>
        ) : error ? (
          <div className="p-4 m-4 bg-red-50 border border-red-200 rounded-md text-red-700">{error}</div>
        ) : (
          <ContractsTable contracts={contracts} />
        )}
      </div>
    </div>
  );
}
