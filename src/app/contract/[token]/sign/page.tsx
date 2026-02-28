'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import ScrollTracker from '@/components/ScrollTracker';
import ConsentCheckbox from '@/components/ConsentCheckbox';
import SignaturePad from '@/components/SignaturePad';
import { buildFallbackHtml } from '@/lib/fallback-html';
import { t } from '@/lib/i18n';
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

  const loadContract = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/contracts/${token}?include=html`, { signal });
      if (!res.ok) throw new Error('Contract not found');
      const data = await res.json();

      if (data.status === 'signed') {
        setContract(data);
        setStep('done');
        return;
      }

      if (data.status !== 'sent') {
        setErrorMsg(t['error.contracts.notReadyToSign']);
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
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setErrorMsg(t['error.contracts.notFound']);
        setStep('error');
      }
    }
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    loadContract(controller.signal);
    return () => controller.abort();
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
        alert(err.error);
        return;
      }

      setStep('done');
    } catch {
      alert(t['error.signingFailed']);
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-500">{t['loading.contract']}</div>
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
          <h2 className="text-2xl font-semibold mb-4">{t['message.contractSigned']}</h2>
          <p className="text-gray-600">
            {t['message.signingConfirmation']}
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
          <h1 className="text-2xl font-bold text-gray-900">{t['page.contractSigning']}</h1>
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
                {scrollCompleted ? t['button.next'] : t['button.scrollToEnd']}
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Consent */}
        {step === 'consent' && (
          <div className="bg-white shadow-lg rounded-lg p-8">
            <h2 className="text-lg font-semibold mb-6">{t['section.consent']}</h2>

            <div className="space-y-4 mb-8">
              <ConsentCheckbox
                label={t['consent.terms']}
                checked={consentTerms}
                onChange={setConsentTerms}
                required
              />
              <ConsentCheckbox
                label={t['consent.data']}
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
                {t['button.back']}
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
                {t['button.goToSignature']}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Signature */}
        {step === 'sign' && (
          <div className="bg-white shadow-lg rounded-lg p-8">
            <h2 className="text-lg font-semibold mb-2">{t['section.signature']}</h2>
            <p className="text-gray-500 text-sm mb-6">
              {t['sign.drawInstructions']}
            </p>

            {submitting && (
              <div className="text-center py-8 text-gray-500">
                {t['loading.savingSignature']}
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
                    {t['sign.drawBeforeSubmit']}
                  </p>
                )}
                <div className="mt-4">
                  <button
                    onClick={() => setStep('consent')}
                    className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
                  >
                    &larr; {t['button.back']}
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
