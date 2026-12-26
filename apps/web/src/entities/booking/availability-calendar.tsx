import { addDays, kyivDate, type Availability, type DayStatus } from '@alterwear/shared';
import { locale } from '@/shared/i18n/language';
import { formatDate } from '@/shared/lib/format';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const monthName = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Місяць записано першим днем: '2027-03-01'. */
export const monthOf = (date: string) => `${date.slice(0, 7)}-01`;
const shiftMonth = (month: string, delta: number) => {
  const date = new Date(month);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 10);
};
export const lastDayOf = (month: string) => addDays(shiftMonth(month, 1), -1);

/** Стан видно не лише за кольором: у часткових днів пунктирна рамка, зайняті закреслено. */
const statuses: Record<DayStatus, { label: string; className: string }> = {
  free: { label: 'вільно', className: 'bg-good/20 text-good' },
  alternative: {
    label: 'є з іншою комплектацією',
    className: 'border border-dashed border-warn bg-warn/15 text-warn',
  },
  busy: { label: 'зайнято', className: 'bg-bad/20 text-bad line-through' },
  closed: { label: 'вибрати не можна', className: 'text-muted/50' },
};

type Props = {
  month: string;
  onMonthChange: (month: string) => void;
  days: Availability['days'] | undefined;
  /** Останній день, на який приймають бронь. */
  horizon: string;
  from: string;
  to: string;
  onSelect: (from: string, to: string) => void;
};

/**
 * Перше натискання вибирає день видачі, друге день повернення.
 * Зайнятий день теж можна вибрати: тоді сайт порадить інші дати й комплекти.
 */
export function AvailabilityCalendar({ month, onMonthChange, days, horizon, from, to, onSelect }: Props) {
  const today = kyivDate();
  const last = lastDayOf(month);
  const dates = Array.from({ length: Number(last.slice(8)) }, (_, index) => addDays(month, index));
  const offset = (new Date(month).getUTCDay() + 6) % 7;
  const statusOf = new Map(days?.map(({ date, status }) => [date, status]));

  const pick = (day: string) => {
    const startsAgain = !from || from !== to || day < from;
    onSelect(startsAgain ? day : from, day);
  };

  const arrowClass = 'size-11 rounded-full text-xl transition hover:bg-line disabled:opacity-30';
  return (
    <div>
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Попередній місяць"
          className={arrowClass}
          disabled={month <= monthOf(today)}
          onClick={() => onMonthChange(shiftMonth(month, -1))}
        >
          ←
        </button>
        <p className="font-semibold" aria-live="polite">
          {monthName.format(new Date(month))}
        </p>
        <button
          type="button"
          aria-label="Наступний місяць"
          className={arrowClass}
          disabled={last >= horizon}
          onClick={() => onMonthChange(shiftMonth(month, 1))}
        >
          →
        </button>
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1 text-center text-sm text-muted" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-1">
            {day}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {dates.map((day, index) => {
          const status = statusOf.get(day) ?? 'closed';
          const { label, className } = statuses[status];
          const isSelected = Boolean(from) && day >= from && day <= to;
          return (
            <button
              key={day}
              type="button"
              style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
              disabled={status === 'closed'}
              aria-pressed={isSelected}
              aria-label={`${formatDate(day)}, ${label}`}
              onClick={() => pick(day)}
              className={`h-11 rounded-lg transition enabled:hover:ring-1 enabled:hover:ring-muted ${className} ${
                isSelected ? 'font-bold ring-2 ring-ink' : ''
              }`}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted">
        {Object.entries(statuses).map(([status, { label, className }]) => (
          <li key={status} className="flex items-center gap-2">
            <span aria-hidden="true" className={`grid size-6 place-items-center rounded-md text-xs ${className}`}>
              7
            </span>
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
