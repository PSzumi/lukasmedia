'use client';

import StatusBadge from './StatusBadge';

interface Contract {
  id: string;
  token: string;
  client_name: string;
  event_name: string | null;
  product: string;
  status: string;
  amount: number;
  date_start: string;
  date_end: string;
  created_at: string;
  salespeople?: { name: string } | null;
}

interface ContractsTableProps {
  contracts: Contract[];
  showSalesperson?: boolean;
}

export default function ContractsTable({ contracts, showSalesperson = true }: ContractsTableProps) {
  if (contracts.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        Brak umów do wyświetlenia
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Klient</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Wydarzenie</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
            {showSalesperson && (
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Handlowiec</th>
            )}
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Kwota</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Akcje</th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {contracts.map(contract => (
            <tr key={contract.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm text-gray-900">{contract.client_name}</td>
              <td className="px-4 py-3 text-sm text-gray-600">{contract.event_name || contract.product}</td>
              <td className="px-4 py-3"><StatusBadge status={contract.status} /></td>
              {showSalesperson && (
                <td className="px-4 py-3 text-sm text-gray-600">
                  {contract.salespeople?.name || '—'}
                </td>
              )}
              <td className="px-4 py-3 text-sm text-gray-900">
                {contract.amount ? `${contract.amount.toLocaleString('pl-PL')} zł` : '—'}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600">
                {contract.date_start}
                {contract.date_end && contract.date_end !== contract.date_start && ` — ${contract.date_end}`}
              </td>
              <td className="px-4 py-3 text-sm">
                <a
                  href={`/contract/${contract.token}/review`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 font-medium"
                >
                  Podgląd
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
