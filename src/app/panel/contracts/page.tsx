'use client';

import { useEffect, useState, useCallback } from 'react';
import ContractsTable from '@/components/admin/ContractsTable';
import { t } from '@/lib/i18n';

export default function PanelContractsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [contracts, setContracts] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [salespersonId, setSalespersonId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const LIMIT = 50;

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/session', { signal: controller.signal })
      .then(res => res.json())
      .then(data => {
        if (data.role === 'sales') setSalespersonId(data.id);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const loadContracts = useCallback(async (signal?: AbortSignal, loadPage = 1) => {
    if (!salespersonId) return;
    setLoading(true);
    const params = new URLSearchParams({ salesperson_id: salespersonId });
    if (statusFilter) params.set('status', statusFilter);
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
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setContracts([]);
    } finally {
      setLoading(false);
    }
  }, [salespersonId, statusFilter]);

  useEffect(() => {
    const controller = new AbortController();
    loadContracts(controller.signal);
    return () => controller.abort();
  }, [loadContracts]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t['page.myContracts']}</h1>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex gap-4">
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
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {loading && contracts.length === 0 ? (
          <div className="p-8 text-center text-gray-500">{t['loading.generic']}</div>
        ) : (
          <>
            <ContractsTable contracts={contracts} showSalesperson={false} />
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
