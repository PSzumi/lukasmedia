'use client';

import { useState } from 'react';
import { t } from '@/lib/i18n';

export default function ImportButton() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function handleImport() {
    setLoading(true);
    setResult(null);

    try {
      const res = await fetch('/api/sheets/import', { method: 'POST' });
      const data = await res.json();

      if (res.ok) {
        setResult(`Przetworzono: ${data.przetworzono}, utworzono: ${data.utworzono}, błędy: ${data.bledy}`);
      } else {
        setResult(`Błąd: ${data.error || 'Nieznany błąd'}`);
      }
    } catch {
      setResult(t['error.connection']);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex items-center gap-3">
      <button
        onClick={handleImport}
        disabled={loading}
        className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white text-sm font-medium rounded-md transition-colors"
      >
        {loading ? t['button.importing'] : t['button.importFromSheets']}
      </button>
      {result && (
        <span className="text-sm text-gray-600">{result}</span>
      )}
    </div>
  );
}
