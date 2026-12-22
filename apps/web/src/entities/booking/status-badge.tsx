import type { BookingStatus } from '@alterwear/shared';

const statuses: Record<BookingStatus, { label: string; className: string }> = {
  hold: { label: 'Резерв', className: 'bg-gold text-ink' },
  pending: { label: 'Чекає на менеджера', className: 'bg-line text-ink' },
  confirmed: { label: 'Підтверджено', className: 'bg-emerald-700 text-white' },
  issued: { label: 'Видано', className: 'bg-ink text-white' },
  returned: { label: 'Повернено', className: 'border border-line text-muted' },
  cancelled: { label: 'Скасовано', className: 'border border-line text-muted' },
  rejected: { label: 'Відхилено', className: 'border border-curtain text-curtain' },
  expired: { label: 'Резерв минув', className: 'border border-line text-muted' },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const { label, className } = statuses[status];
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${className}`}>{label}</span>;
}
