'use client';

import { useState } from 'react';

interface Salesperson {
  id: string;
  name: string;
  phone: string;
}

interface SalespeopleTableProps {
  salespeople: Salesperson[];
  onRefresh: () => void;
}

export default function SalespeopleTable({ salespeople, onRefresh }: SalespeopleTableProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  async function handleAdd() {
    setError('');
    const res = await fetch('/api/salespeople', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName, phone: newPhone }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Błąd dodawania');
      return;
    }
    setNewName('');
    setNewPhone('');
    setShowAdd(false);
    onRefresh();
  }

  async function handleSave(id: string) {
    setError('');
    const res = await fetch(`/api/salespeople/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName, phone: editPhone }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Błąd zapisu');
      return;
    }
    setEditingId(null);
    onRefresh();
  }

  async function handleDelete(id: string) {
    if (!confirm('Czy na pewno chcesz usunąć tego handlowca?')) return;
    await fetch(`/api/salespeople/${id}`, { method: 'DELETE' });
    onRefresh();
  }

  function startEdit(sp: Salesperson) {
    setEditingId(sp.id);
    setEditName(sp.name);
    setEditPhone(sp.phone);
    setError('');
  }

  return (
    <div>
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Imię i nazwisko</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Telefon</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Akcje</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {salespeople.map(sp => (
              <tr key={sp.id} className="hover:bg-gray-50">
                {editingId === sp.id ? (
                  <>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="tel"
                        value={editPhone}
                        onChange={e => setEditPhone(e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      />
                    </td>
                    <td className="px-4 py-2 space-x-2">
                      <button
                        onClick={() => handleSave(sp.id)}
                        className="text-green-600 hover:text-green-800 text-sm font-medium"
                      >
                        Zapisz
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="text-gray-500 hover:text-gray-700 text-sm"
                      >
                        Anuluj
                      </button>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-4 py-3 text-sm text-gray-900">{sp.name}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{sp.phone}</td>
                    <td className="px-4 py-3 space-x-2">
                      <button
                        onClick={() => startEdit(sp)}
                        className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                      >
                        Edytuj
                      </button>
                      <button
                        onClick={() => handleDelete(sp.id)}
                        className="text-red-600 hover:text-red-800 text-sm font-medium"
                      >
                        Usuń
                      </button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add form */}
      {showAdd ? (
        <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Nowy handlowiec</h4>
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="Imię i nazwisko"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
            <input
              type="tel"
              placeholder="Numer telefonu"
              value={newPhone}
              onChange={e => setNewPhone(e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
            <button
              onClick={handleAdd}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
            >
              Dodaj
            </button>
            <button
              onClick={() => { setShowAdd(false); setError(''); }}
              className="px-4 py-2 text-gray-600 text-sm hover:text-gray-800"
            >
              Anuluj
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowAdd(true)}
          className="mt-4 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
        >
          + Dodaj handlowca
        </button>
      )}
    </div>
  );
}
