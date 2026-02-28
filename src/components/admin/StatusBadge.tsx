import { t } from '@/lib/i18n';

const statusConfig: Record<string, { label: string; className: string }> = {
  draft: { label: t['status.draft'], className: 'bg-gray-100 text-gray-700' },
  sent: { label: t['status.sent'], className: 'bg-blue-100 text-blue-700' },
  signed: { label: t['status.signed'], className: 'bg-green-100 text-green-700' },
  cancelled: { label: t['status.cancelled'], className: 'bg-red-100 text-red-700' },
  active: { label: t['status.active'], className: 'bg-green-100 text-green-700' },
};

export default function StatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] || { label: status, className: 'bg-gray-100 text-gray-700' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}
