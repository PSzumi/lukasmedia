'use client';

import { useEffect, useState, useCallback } from 'react';
import ReservationsTable from '@/components/admin/ReservationsTable';

export default function AdminReservationsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [reservations, setReservations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [clientName, setClientName] = useState('');

  const loadReservations = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    if (clientName) params.set('client_name', clientName);

    try {
      const res = await fetch(`/api/reservations?${params}`);
      if (!res.ok) throw new Error('fetch failed');
      const data = await res.json();
      if (Array.isArray(data)) setReservations(data);
      setError('');
    } catch {
      setError('Nie udało się pobrać rezerwacji');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, clientName]);

  useEffect(() => {
    loadReservations();
  }, [loadReservations]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Rezerwacje</h1>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex flex-wrap gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Klient</label>
            <input
              type="text"
              placeholder="Szukaj klienta..."
              value={clientName}
              onChange={e => setClientName(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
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

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Ładowanie...</div>
        ) : error ? (
          <div className="p-4 m-4 bg-red-50 border border-red-200 rounded-md text-red-700">{error}</div>
        ) : (
          <ReservationsTable reservations={reservations} />
        )}
      </div>
    </div>
  );
}
