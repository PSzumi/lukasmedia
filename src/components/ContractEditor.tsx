'use client';

import { useState, useEffect } from 'react';
import type { Contract } from '@/lib/supabase';

interface ContractEditorProps {
  contract: Contract;
  onSave: (updates: Partial<Contract>) => Promise<void>;
  onApprove: () => Promise<void>;
  onReject: () => Promise<void>;
}

export default function ContractEditor({
  contract,
  onSave,
  onApprove,
  onReject,
}: ContractEditorProps) {
  const [formData, setFormData] = useState({
    client_name: contract.client_name,
    client_address: contract.client_address || '',
    client_nip: contract.client_nip || '',
    product: contract.product,
    amount: contract.amount.toString(),
    date_start: contract.date_start,
    date_end: contract.date_end,
  });
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);

  // Re-sync form when contract prop changes (e.g. after save)
  // updated_at changes whenever any field changes, so it's sufficient as a trigger
  useEffect(() => {
    setFormData({
      client_name: contract.client_name,
      client_address: contract.client_address || '',
      client_nip: contract.client_nip || '',
      product: contract.product,
      amount: contract.amount.toString(),
      date_start: contract.date_start,
      date_end: contract.date_end,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contract.id, contract.updated_at]);

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        client_name: formData.client_name,
        client_address: formData.client_address || null,
        client_nip: formData.client_nip || null,
        product: formData.product,
        amount: parseFloat(formData.amount),
        date_start: formData.date_start,
        date_end: formData.date_end,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    setApproving(true);
    try {
      await onApprove();
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <h2 className="text-lg font-semibold mb-4">Edycja umowy</h2>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Imie i nazwisko klienta
          </label>
          <input
            type="text"
            value={formData.client_name}
            onChange={(e) => handleChange('client_name', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Produkt / Usluga
          </label>
          <input
            type="text"
            value={formData.product}
            onChange={(e) => handleChange('product', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Kwota netto (PLN)
          </label>
          <input
            type="number"
            value={formData.amount}
            onChange={(e) => handleChange('amount', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            step="0.01"
            min="0"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Data rozpoczecia
            </label>
            <input
              type="date"
              value={formData.date_start}
              onChange={(e) => handleChange('date_start', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Data zakonczenia
            </label>
            <input
              type="date"
              value={formData.date_end}
              onChange={(e) => handleChange('date_end', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Adres klienta
          </label>
          <input
            type="text"
            value={formData.client_address}
            onChange={(e) => handleChange('client_address', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            NIP klienta
          </label>
          <input
            type="text"
            value={formData.client_nip}
            onChange={(e) => handleChange('client_nip', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Opcjonalnie"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full px-4 py-2 text-sm font-medium text-white bg-gray-600 rounded-md hover:bg-gray-700 disabled:opacity-50"
        >
          {saving ? 'Zapisywanie...' : 'Zapisz zmiany i regeneruj'}
        </button>

        <button
          onClick={handleApprove}
          disabled={approving}
          className="w-full px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 disabled:opacity-50"
        >
          {approving ? 'Zatwierdzanie...' : 'Zatwierdz i wyslij do klienta'}
        </button>

        <button
          onClick={onReject}
          className="w-full px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-md hover:bg-red-50"
        >
          Odrzuc umowe
        </button>
      </div>
    </div>
  );
}
