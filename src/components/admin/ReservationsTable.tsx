'use client';

import StatusBadge from './StatusBadge';
import { t } from '@/lib/i18n';

interface Reservation {
  id: string;
  client_name: string;
  date: string;
  time: string;
  description: string | null;
  status: string;
  calendar_event_id: string | null;
}

interface ReservationsTableProps {
  reservations: Reservation[];
}

export default function ReservationsTable({ reservations }: ReservationsTableProps) {
  if (reservations.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        {t['message.noReservations']}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.client']}</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.date']}</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.time']}</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.description']}</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.status']}</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t['table.calendar']}</th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {reservations.map(reservation => (
            <tr key={reservation.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm text-gray-900">{reservation.client_name}</td>
              <td className="px-4 py-3 text-sm text-gray-600">{reservation.date}</td>
              <td className="px-4 py-3 text-sm text-gray-600">{reservation.time}</td>
              <td className="px-4 py-3 text-sm text-gray-600">{reservation.description || '—'}</td>
              <td className="px-4 py-3"><StatusBadge status={reservation.status} /></td>
              <td className="px-4 py-3 text-sm text-gray-600">
                {reservation.calendar_event_id ? t['status.synchronized'] : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
