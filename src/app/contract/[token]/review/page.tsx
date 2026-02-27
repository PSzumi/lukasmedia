'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import ContractViewer from '@/components/ContractViewer';
import ContractEditor from '@/components/ContractEditor';
import type { Contract } from '@/lib/supabase';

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
      const res = await fetch(`/api/contracts/${token}`);
      if (!res.ok) throw new Error('Contract not found');
      const data = await res.json();
      setContract(data);

      // Load template for rendering
      const templateRes = await fetch(`/api/contracts/${token}`);
      const contractData = await templateRes.json();
      setContract(contractData);
    } catch {
      setError('Nie znaleziono umowy');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadContract();
  }, [loadContract]);

  // Render contract HTML on client when contract data changes
  useEffect(() => {
    if (!contract) return;

    // Fetch template and render
    fetch('/api/contracts/' + token)
      .then(r => r.json())
      .then(data => {
        // Use a simple client-side template render
        const templateHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; line-height: 1.6;">
            <h1 style="text-align: center; font-size: 18px;">UMOWA O SWIADCZENIE USLUG</h1>
            <p style="text-align: center;">zawarta w dniu ${new Date().toLocaleDateString('pl-PL')}</p>

            <div style="margin: 30px 0;">
              <p><strong>Zleceniodawca:</strong></p>
              <p>${data.client_name}</p>
              <p>Adres: ${data.client_address || 'Nie podano'}</p>
              <p>NIP: ${data.client_nip || 'Nie dotyczy'}</p>
            </div>

            <div style="margin: 20px 0;">
              <p><strong>&sect; 1. Przedmiot umowy</strong></p>
              <p>${data.product}</p>
            </div>

            <div style="margin: 20px 0;">
              <p><strong>&sect; 2. Okres obowiazywania</strong></p>
              <p>Od <strong>${data.date_start}</strong> do <strong>${data.date_end}</strong></p>
            </div>

            <div style="margin: 20px 0;">
              <p><strong>&sect; 3. Wynagrodzenie</strong></p>
              <p style="font-size: 16px; font-weight: bold;">${Number(data.amount).toFixed(2)} PLN netto</p>
            </div>

            <div style="margin: 20px 0;">
              <p><strong>&sect; 4. Postanowienia koncowe</strong></p>
              <p>1. Wszelkie zmiany niniejszej umowy wymagaja formy pisemnej pod rygorem niewaznosci.</p>
              <p>2. W sprawach nieuregulowanych stosuje sie przepisy Kodeksu Cywilnego.</p>
            </div>
          </div>
        `;
        setHtmlContent(templateHtml);
      });
  }, [contract, token]);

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
          <div className="text-4xl mb-4">✅</div>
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
