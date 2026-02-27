'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import ScrollTracker from '@/components/ScrollTracker';
import ConsentCheckbox from '@/components/ConsentCheckbox';
import SignaturePad from '@/components/SignaturePad';
import type { Contract } from '@/lib/supabase';

type Step = 'loading' | 'read' | 'consent' | 'sign' | 'done' | 'error';

// Strip global CSS selectors that would leak into the page
function scopeContractHtml(html: string): string {
  return html
    .replace(/<!DOCTYPE[^>]*>/i, '')
    .replace(/<\/?html[^>]*>/gi, '')
    .replace(/<head>[\s\S]*?<\/head>/gi, (match) => {
      // Keep only the <style> block, strip <meta> etc.
      const styleMatch = match.match(/<style[\s\S]*?<\/style>/i);
      if (!styleMatch) return '';
      // Scope dangerous global selectors
      let style = styleMatch[0];
      style = style.replace(/(\s)\*\s*\{/g, '$1.contract-scoped * {');
      style = style.replace(/(\s)body\s*\{/g, '$1.contract-scoped {');
      return style;
    })
    .replace(/<\/?body[^>]*>/gi, '');
}

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildFallbackHtml(data: Contract): string {
  // Rental contract format
  if (data.event_name) {
    const eventName = escapeHtml(data.event_name || data.product || '');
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
            ul. Kościerska 8<br>89-600 Chojnice<br>NIP: 555 213 07 72
          </div>
        </div>
        <h1 style="font-size:18px;font-weight:normal;margin-bottom:16px;">Umowa Najmu: ${eventName}</h1>
        <p style="margin-bottom:8px;"><strong>Okres najmu:</strong> ${rentalPeriod}</p>
        ${data.delivery_address ? `<p style="margin-bottom:8px;"><strong>Adres dostawy:</strong> ${escapeHtml(data.delivery_address)}</p>` : ''}
        <p style="margin-bottom:16px;"><strong>Kwota brutto:</strong> ${Number(data.amount).toFixed(2)} zł</p>
        <div style="border:1px solid #ccc;padding:12px;margin:20px 0;">
          <p>Rozumiem i akceptuję niniejsze Zamówienie i OWU.</p>
        </div>
        <div style="border:1px solid #ccc;padding:16px;margin-top:30px;">
          <p style="color:#666;font-size:11px;">Podpis:</p>
          <p>${escapeHtml(data.client_name)}</p>
        </div>
      </div>`;
  }

  // Legacy format
  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; line-height: 1.6;">
      <h1 style="text-align: center; font-size: 18px;">UMOWA O SWIADCZENIE USLUG</h1>
      <p style="text-align: center;">zawarta w dniu ${escapeHtml(new Date(data.created_at).toLocaleDateString('pl-PL'))}</p>
      <div style="margin: 30px 0;">
        <p><strong>Zleceniodawca:</strong> ${escapeHtml(data.client_name)}</p>
        <p>Adres: ${escapeHtml(data.client_address || 'Nie podano')}</p>
        <p>NIP: ${escapeHtml(data.client_nip || 'Nie dotyczy')}</p>
      </div>
      <div style="margin: 30px 0;">
        <p><strong>Zleceniobiorca:</strong> CT MEDIA GROUP sp. z o.o.</p>
        <p>Adres: ul. Kościerska 8, 89-600 Chojnice</p>
        <p>NIP: 555 213 07 72</p>
      </div>
      <div style="margin: 20px 0;">
        <p><strong>&sect; 1. Przedmiot umowy</strong></p>
        <p>${escapeHtml(data.product)}</p>
      </div>
      <div style="margin: 20px 0;">
        <p><strong>&sect; 2. Okres</strong></p>
        <p>Od <strong>${escapeHtml(data.date_start)}</strong> do <strong>${escapeHtml(data.date_end)}</strong></p>
      </div>
      <div style="margin: 20px 0;">
        <p><strong>&sect; 3. Wynagrodzenie</strong></p>
        <p style="font-size: 16px; font-weight: bold;">${escapeHtml(Number(data.amount).toFixed(2))} PLN netto</p>
      </div>
    </div>
  `;
}

export default function ContractSignPage() {
  const params = useParams();
  const token = params.token as string;

  const [contract, setContract] = useState<Contract | null>(null);
  const [htmlContent, setHtmlContent] = useState('');
  const [step, setStep] = useState<Step>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  // Scroll tracking
  const [scrollCompleted, setScrollCompleted] = useState(false);
  const [scrollCompletedAt, setScrollCompletedAt] = useState<string | null>(null);

  // Consent
  const [consentTerms, setConsentTerms] = useState(false);
  const [consentData, setConsentData] = useState(false);

  // Signature
  const [signatureEmpty, setSignatureEmpty] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadContract = useCallback(async () => {
    try {
      const res = await fetch(`/api/contracts/${token}?include=html`);
      if (!res.ok) throw new Error('Contract not found');
      const data = await res.json();

      if (data.status === 'signed') {
        setContract(data);
        setStep('done');
        return;
      }

      if (data.status !== 'sent') {
        setErrorMsg('Ta umowa nie jest gotowa do podpisu.');
        setStep('error');
        return;
      }

      setContract(data);

      // Use server-rendered HTML, fallback to client-side build
      if (data.rendered_html) {
        setHtmlContent(data.rendered_html);
      } else {
        setHtmlContent(buildFallbackHtml(data));
      }
      setStep('read');
    } catch {
      setErrorMsg('Nie znaleziono umowy');
      setStep('error');
    }
  }, [token]);

  useEffect(() => {
    loadContract();
  }, [loadContract]);

  const handleScrollComplete = useCallback(() => {
    setScrollCompleted(true);
    setScrollCompletedAt(new Date().toISOString());
  }, []);

  const handleSignature = async (dataUrl: string) => {
    if (!contract) return;
    setSubmitting(true);

    try {
      const res = await fetch(`/api/contracts/${token}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signature_image: dataUrl,
          scroll_completed_at: scrollCompletedAt,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(`Blad: ${err.error}`);
        return;
      }

      setStep('done');
    } catch {
      alert('Wystapil blad podczas podpisywania. Sprobuj ponownie.');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-500">Ladowanie umowy...</div>
      </div>
    );
  }

  if (step === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-red-600 text-lg">{errorMsg}</p>
        </div>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white shadow-lg rounded-lg p-8 max-w-md text-center">
          <div className="text-5xl mb-4">&#10004;</div>
          <h2 className="text-2xl font-semibold mb-4">Umowa podpisana!</h2>
          <p className="text-gray-600">
            Dziekujemy za podpisanie umowy. Kopia zostanie wyslana na podany adres.
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto py-8 px-4">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Podpisywanie umowy</h1>
          <p className="text-gray-500 mt-1">
            {contract?.client_name} &mdash; {contract?.event_name || contract?.product}
          </p>
        </div>

        {/* Step 1: Read contract */}
        {step === 'read' && (
          <div className="bg-white shadow-lg rounded-lg overflow-hidden">
            <ScrollTracker onScrollComplete={handleScrollComplete}>
              <div
                className="p-8 contract-scoped"
                dangerouslySetInnerHTML={{ __html: scopeContractHtml(htmlContent) }}
              />
            </ScrollTracker>

            <div className="border-t p-6 text-center">
              <button
                onClick={() => setStep('consent')}
                disabled={!scrollCompleted}
                className={`px-8 py-3 text-sm font-medium rounded-md transition-colors ${
                  scrollCompleted
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                {scrollCompleted ? 'Dalej' : 'Przewin do konca dokumentu'}
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Consent */}
        {step === 'consent' && (
          <div className="bg-white shadow-lg rounded-lg p-8">
            <h2 className="text-lg font-semibold mb-6">Zgody</h2>

            <div className="space-y-4 mb-8">
              <ConsentCheckbox
                label="Akceptuje warunki umowy przedstawionej powyzej"
                checked={consentTerms}
                onChange={setConsentTerms}
                required
              />
              <ConsentCheckbox
                label="Potwierdzam poprawnosc moich danych osobowych zawartych w umowie"
                checked={consentData}
                onChange={setConsentData}
                required
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep('read')}
                className="px-6 py-3 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Wstecz
              </button>
              <button
                onClick={() => setStep('sign')}
                disabled={!consentTerms || !consentData}
                className={`flex-1 px-6 py-3 text-sm font-medium rounded-md transition-colors ${
                  consentTerms && consentData
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                Przejdz do podpisu
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Signature */}
        {step === 'sign' && (
          <div className="bg-white shadow-lg rounded-lg p-8">
            <h2 className="text-lg font-semibold mb-2">Podpis</h2>
            <p className="text-gray-500 text-sm mb-6">
              Narysuj swoj podpis w polu ponizej
            </p>

            {submitting && (
              <div className="text-center py-8 text-gray-500">
                Zapisywanie podpisu...
              </div>
            )}

            {!submitting && (
              <>
                <SignaturePad
                  onSignatureChange={(isEmpty) => setSignatureEmpty(isEmpty)}
                  onSave={handleSignature}
                />
                {signatureEmpty && (
                  <p className="text-sm text-amber-600 mt-2 text-center">
                    Narysuj podpis przed zatwierdzeniem
                  </p>
                )}
                <div className="mt-4">
                  <button
                    onClick={() => setStep('consent')}
                    className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
                  >
                    &larr; Wstecz
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
