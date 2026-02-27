'use client';

import StatusBadge from './StatusBadge';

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
        Brak rezerwacji do wyświetlenia
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Klient</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Godzina</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Opis</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Kalendarz</th>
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
                {reservation.calendar_event_id ? 'Zsynchronizowana' : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
