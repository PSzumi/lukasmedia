'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import ContractViewer from '@/components/ContractViewer';
import ContractEditor from '@/components/ContractEditor';
import type { Contract } from '@/lib/supabase';

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildFallbackHtml(data: Contract): string {
  const eventName = escapeHtml(data.event_name || data.product || '');

  // Rental contract format
  if (data.event_name) {
    let rentalPeriod = escapeHtml(data.date_start);
    if (data.time_start) rentalPeriod += ` ${escapeHtml(data.time_start)}`;
    rentalPeriod += ` - ${escapeHtml(data.date_end)}`;
    if (data.time_end) rentalPeriod += ` ${escapeHtml(data.time_end)}`;

    return `
      <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; line-height: 1.5; font-size: 12px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:24px;">
          <div>
            <strong>${escapeHtml(data.client_name)}</strong><br>
            ${data.client_address ? escapeHtml(data.client_address) + '<br>' : ''}
            ${data.client_nip ? 'NIP: ' + escapeHtml(data.client_nip) : ''}
          </div>
          <div style="text-align:right;">
            <strong>CT MEDIA GROUP sp. z o.o.</strong><br>
            ul. Kościerska 8<br>89-600 Chojnice
          </div>
        </div>
        <h1 style="font-size:18px;font-weight:normal;margin-bottom:16px;">Umowa Najmu: ${eventName}</h1>
        <p style="margin-bottom:8px;"><strong>Okres najmu:</strong> ${rentalPeriod}</p>
        ${data.delivery_address ? `<p style="margin-bottom:8px;"><strong>Adres dostawy:</strong> ${escapeHtml(data.delivery_address)}</p>` : ''}
        <p style="margin-bottom:16px;"><strong>Kwota brutto:</strong> ${Number(data.amount).toFixed(2)} zł</p>
        <p style="color:#999;font-size:11px;">Pełna wersja umowy jest generowana po stronie serwera.</p>
      </div>`;
  }

  // Legacy format
  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; line-height: 1.6;">
      <h1 style="text-align: center; font-size: 18px;">UMOWA O SWIADCZENIE USLUG</h1>
      <p style="text-align: center;">zawarta w dniu ${escapeHtml(new Date().toLocaleDateString('pl-PL'))}</p>
      <div style="margin: 30px 0;">
        <p><strong>Zleceniodawca:</strong></p>
        <p>${escapeHtml(data.client_name)}</p>
        <p>Adres: ${escapeHtml(data.client_address || 'Nie podano')}</p>
        <p>NIP: ${escapeHtml(data.client_nip || 'Nie dotyczy')}</p>
      </div>
      <div style="margin: 20px 0;">
        <p><strong>&sect; 1. Przedmiot umowy</strong></p>
        <p>${escapeHtml(data.product)}</p>
      </div>
      <div style="margin: 20px 0;">
        <p><strong>&sect; 2. Okres obowiazywania</strong></p>
        <p>Od <strong>${escapeHtml(data.date_start)}</strong> do <strong>${escapeHtml(data.date_end)}</strong></p>
      </div>
      <div style="margin: 20px 0;">
        <p><strong>&sect; 3. Wynagrodzenie</strong></p>
        <p style="font-size: 16px; font-weight: bold;">${escapeHtml(Number(data.amount).toFixed(2))} PLN netto</p>
      </div>
    </div>
  `;
}

export default function ContractReviewPage() {
  const params = useParams();
  const token = params.token as string;

  const [contract, setContract] = useState<Contract | null>(null);
  const [htmlContent, setHtmlContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [signLink, setSignLink] = useState('');

  const loadContract = useCallback(async () => {
    try {
      const res = await fetch(`/api/contracts/${token}?include=html`);
      if (!res.ok) throw new Error('Contract not found');
      const data = await res.json();
      setContract(data);

      // Use server-rendered HTML, fallback to client-side build
      if (data.rendered_html) {
        setHtmlContent(data.rendered_html);
      } else {
        setHtmlContent(buildFallbackHtml(data));
      }
    } catch {
      setError('Nie znaleziono umowy');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadContract();
  }, [loadContract]);

  const handleSave = async (updates: Partial<Contract>) => {
    const res = await fetch(`/api/contracts/${token}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });

    if (!res.ok) {
      throw new Error('Failed to save');
    }

    const updated = await res.json();
    setContract(updated);

    // Re-fetch with rendered HTML
    const htmlRes = await fetch(`/api/contracts/${token}?include=html`);
    if (htmlRes.ok) {
      const htmlData = await htmlRes.json();
      if (htmlData.rendered_html) {
        setHtmlContent(htmlData.rendered_html);
      } else {
        setHtmlContent(buildFallbackHtml(htmlData));
      }
    }
  };

  const handleApprove = async () => {
    const res = await fetch(`/api/contracts/${token}/approve`, {
      method: 'POST',
    });

    if (!res.ok) {
      const err = await res.json();
      alert(`Blad: ${err.error}`);
      return;
    }

    const data = await res.json();
    setSignLink(data.sign_link);
  };

  const handleReject = async () => {
    if (!confirm('Czy na pewno chcesz odrzucic te umowe?')) return;

    await fetch(`/api/contracts/${token}`, {
      method: 'DELETE',
    });

    setError('Umowa zostala odrzucona');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-500">Ladowanie umowy...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-red-600 text-lg">{error}</p>
          <a href="/" className="text-blue-600 hover:underline mt-4 inline-block">
            Powrot na strone glowna
          </a>
        </div>
      </div>
    );
  }

  if (signLink) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white shadow-lg rounded-lg p-8 max-w-md text-center">
          <div className="text-4xl mb-4">&#10004;</div>
          <h2 className="text-xl font-semibold mb-4">Umowa zatwierdzona!</h2>
          <p className="text-gray-600 mb-4">
            Link do podpisu dla klienta:
          </p>
          <div className="bg-gray-100 p-3 rounded-md break-all text-sm mb-4">
            {signLink}
          </div>
          <button
            onClick={() => navigator.clipboard.writeText(signLink)}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
          >
            Skopiuj link
          </button>
        </div>
      </div>
    );
  }

  if (!contract) return null;

  return (
    <main className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Podglad umowy</h1>
          <p className="text-gray-500">
            Status: <span className="font-medium">{contract.status}</span>
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Contract preview */}
          <div className="lg:col-span-2">
            <ContractViewer htmlContent={htmlContent} />
          </div>

          {/* Editor sidebar */}
          <div>
            <ContractEditor
              contract={contract}
              onSave={handleSave}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
