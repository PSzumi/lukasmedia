'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import ContractViewer from '@/components/ContractViewer';
import ContractEditor from '@/components/ContractEditor';
import { buildFallbackHtml } from '@/lib/fallback-html';
import { t } from '@/lib/i18n';
import type { Contract } from '@/lib/supabase';

export default function ContractReviewPage() {
  const params = useParams();
  const token = params.token as string;

  const [contract, setContract] = useState<Contract | null>(null);
  const [htmlContent, setHtmlContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [signLink, setSignLink] = useState('');

  const loadContract = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/contracts/${token}?include=html`, { signal });
      if (!res.ok) throw new Error('Contract not found');
      const data = await res.json();
      setContract(data);

      // Use server-rendered HTML, fallback to client-side build
      if (data.rendered_html) {
        setHtmlContent(data.rendered_html);
      } else {
        setHtmlContent(buildFallbackHtml(data));
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(t['error.contracts.notFound']);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    loadContract(controller.signal);
    return () => controller.abort();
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
      alert(err.error);
      return;
    }

    const data = await res.json();
    setSignLink(data.sign_link);
  };

  const handleReject = async () => {
    if (!confirm(t['confirm.rejectContract'])) return;
    try {
      const res = await fetch(`/api/contracts/${token}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error);
        return;
      }
      setError(t['message.contractRejected']);
    } catch {
      alert(t['error.connection']);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-500">{t['loading.contract']}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-red-600 text-lg">{error}</p>
          <a href="/" className="text-blue-600 hover:underline mt-4 inline-block">
            {t['button.backToHome']}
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
          <h2 className="text-xl font-semibold mb-4">{t['message.contractApproved']}</h2>
          <p className="text-gray-600 mb-4">
            {t['message.signLinkLabel']}
          </p>
          <div className="bg-gray-100 p-3 rounded-md break-all text-sm mb-4">
            {signLink}
          </div>
          <button
            onClick={() => navigator.clipboard.writeText(signLink)}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
          >
            {t['button.copyLink']}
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
          <h1 className="text-2xl font-bold text-gray-900">{t['page.contractReview']}</h1>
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
