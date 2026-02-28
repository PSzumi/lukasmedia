'use client';

import StatusBadge from './StatusBadge';
import { t } from '@/lib/i18n';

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
        {t['message.noContracts']}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.client']}</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.event']}</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.status']}</th>
            {showSalesperson && (
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.salesperson']}</th>
            )}
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.amount']}</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.date']}</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.actions']}</th>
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
                  {t['button.preview']}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
