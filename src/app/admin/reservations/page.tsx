'use client';

import { useEffect, useState, useCallback } from 'react';
import ReservationsTable from '@/components/admin/ReservationsTable';
import { t } from '@/lib/i18n';

export default function AdminReservationsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [reservations, setReservations] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [clientName, setClientName] = useState('');
  const LIMIT = 50;

  const loadReservations = useCallback(async (signal?: AbortSignal, loadPage = 1) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    if (clientName) params.set('client_name', clientName);
    params.set('page', String(loadPage));
    params.set('limit', String(LIMIT));

    try {
      const res = await fetch(`/api/reservations?${params}`, { signal });
      if (!res.ok) throw new Error('fetch failed');
      const body = await res.json();
      const items = body.data ?? body;
      if (Array.isArray(items)) {
        setReservations(prev => loadPage === 1 ? items : [...prev, ...items]);
      }
      setTotal(body.total ?? 0);
      setPage(loadPage);
      setError('');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(t['error.reservations.fetchFailed']);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, clientName]);

  useEffect(() => {
    const controller = new AbortController();
    loadReservations(controller.signal);
    return () => controller.abort();
  }, [loadReservations]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t['page.reservations']}</h1>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex flex-wrap gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">{t['label.client']}</label>
            <input
              type="text"
              placeholder={t['placeholder.searchClient']}
              value={clientName}
              onChange={e => setClientName(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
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

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {loading && reservations.length === 0 ? (
          <div className="p-8 text-center text-gray-500">{t['loading.generic']}</div>
        ) : error ? (
          <div className="p-4 m-4 bg-red-50 border border-red-200 rounded-md text-red-700">{error}</div>
        ) : (
          <>
            <ReservationsTable reservations={reservations} />
            {reservations.length < total && (
              <div className="p-4 text-center border-t border-gray-200">
                <button
                  onClick={() => loadReservations(undefined, page + 1)}
                  disabled={loading}
                  className="px-6 py-2 text-sm font-medium text-blue-600 hover:text-blue-800 disabled:opacity-50"
                >
                  {loading ? t['loading.generic'] : `${t['action.loadMore']} (${reservations.length}/${total})`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
