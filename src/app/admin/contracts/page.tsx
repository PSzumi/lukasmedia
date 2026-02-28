'use client';

import { useEffect, useState, useCallback } from 'react';
import ContractsTable from '@/components/admin/ContractsTable';
import { t } from '@/lib/i18n';

interface Salesperson {
  id: string;
  name: string;
}

export default function AdminContractsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [contracts, setContracts] = useState<any[]>([]);
  const [salespeople, setSalespeople] = useState<Salesperson[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const LIMIT = 50;

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [salespersonFilter, setSalespersonFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const loadContracts = useCallback(async (signal?: AbortSignal, loadPage = 1) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (salespersonFilter) params.set('salesperson_id', salespersonFilter);
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    params.set('page', String(loadPage));
    params.set('limit', String(LIMIT));

    try {
      const res = await fetch(`/api/contracts?${params}`, { signal });
      if (!res.ok) throw new Error('fetch failed');
      const body = await res.json();
      const items = body.data ?? body;
      if (Array.isArray(items)) {
        setContracts(prev => loadPage === 1 ? items : [...prev, ...items]);
      }
      setTotal(body.total ?? 0);
      setPage(loadPage);
      setError('');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(t['error.contracts.fetchFailed']);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, salespersonFilter, dateFrom, dateTo]);

  useEffect(() => {
    const controller = new AbortController();
    loadContracts(controller.signal);
    return () => controller.abort();
  }, [loadContracts]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/salespeople', { signal: controller.signal })
      .then(res => res.json())
      .then(data => { if (Array.isArray(data)) setSalespeople(data); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t['page.contracts']}</h1>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex flex-wrap gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">{t['label.status']}</label>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="">{t['status.all']}</option>
              <option value="draft">{t['status.draft']}</option>
              <option value="sent">{t['status.sent']}</option>
              <option value="signed">{t['status.signed']}</option>
              <option value="cancelled">{t['status.cancelled']}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">{t['label.salesperson']}</label>
            <select
              value={salespersonFilter}
              onChange={e => setSalespersonFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="">{t['message.allSalespeople']}</option>
              {salespeople.map(sp => (
                <option key={sp.id} value={sp.id}>{sp.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">{t['label.dateFrom']}</label>
            <input
              type="date"
              value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">{t['label.dateTo']}</label>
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
        {loading && contracts.length === 0 ? (
          <div className="p-8 text-center text-gray-500">{t['loading.generic']}</div>
        ) : error ? (
          <div className="p-4 m-4 bg-red-50 border border-red-200 rounded-md text-red-700">{error}</div>
        ) : (
          <>
            <ContractsTable contracts={contracts} />
            {contracts.length < total && (
              <div className="p-4 text-center border-t border-gray-200">
                <button
                  onClick={() => loadContracts(undefined, page + 1)}
                  disabled={loading}
                  className="px-6 py-2 text-sm font-medium text-blue-600 hover:text-blue-800 disabled:opacity-50"
                >
                  {loading ? t['loading.generic'] : `${t['action.loadMore']} (${contracts.length}/${total})`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
