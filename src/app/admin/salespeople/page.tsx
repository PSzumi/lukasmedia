'use client';

import { useEffect, useState, useCallback } from 'react';
import SalespeopleTable from '@/components/admin/SalespeopleTable';

interface Salesperson {
  id: string;
  name: string;
  phone: string;
}

export default function AdminSalespeoplePage() {
  const [salespeople, setSalespeople] = useState<Salesperson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSalespeople = useCallback(async () => {
    try {
      const res = await fetch('/api/salespeople');
      if (!res.ok) throw new Error('fetch failed');
      const data = await res.json();
      if (Array.isArray(data)) setSalespeople(data);
      setError('');
    } catch {
      setError('Nie udało się pobrać handlowców');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSalespeople();
  }, [loadSalespeople]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Handlowcy</h1>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        {loading ? (
          <div className="text-center py-8 text-gray-500">Ładowanie...</div>
        ) : error ? (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md text-red-700">{error}</div>
        ) : (
          <SalespeopleTable salespeople={salespeople} onRefresh={loadSalespeople} />
        )}
      </div>
    </div>
  );
}
