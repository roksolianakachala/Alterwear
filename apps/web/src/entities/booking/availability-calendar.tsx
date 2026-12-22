import { addDays, BOOKING_HORIZON_DAYS, kyivDate } from '@alterwear/shared';
import { formatDate } from '@/shared/lib/format';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const monthName = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Місяць записано першим днем: '2027-03-01'. */
export const monthOf = (date: string) => `${date.slice(0, 7)}-01`;
const shiftMonth = (month: string, delta: number) => {
  const date = new Date(month);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 10);
};
export const lastDayOf = (month: string) => addDays(shiftMonth(month, 1), -1);

type Props = {
  month: string;
  onMonthChange: (month: string) => void;
  busyDates: ReadonlySet<string>;
  from: string;
  to: string;
  onSelect: (from: string, to: string) => void;
};

/** Перше натискання вибирає день видачі, друге день повернення. */
export function AvailabilityCalendar({ month, onMonthChange, busyDates, from, to, onSelect }: Props) {
  const today = kyivDate();
  const horizon = addDays(today, BOOKING_HORIZON_DAYS);
  const last = lastDayOf(month);
  const days = Array.from({ length: Number(last.slice(8)) }, (_, index) => addDays(month, index));
  const offset = (new Date(month).getUTCDay() + 6) % 7;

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
      <div className="mt-1 grid grid-cols-7 text-center text-sm text-muted" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-1">
            {day}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {days.map((day, index) => {
          const isBusy = busyDates.has(day);
          const isSelected = Boolean(from) && day >= from && day <= to;
          return (
            <button
              key={day}
              type="button"
              style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
              disabled={isBusy || day < today || day > horizon}
              aria-pressed={isSelected}
              aria-label={`${formatDate(day)}${isBusy ? ', зайнято' : ''}`}
              onClick={() => pick(day)}
              className={`h-11 transition ${
                isSelected
                  ? `bg-ink font-semibold text-ground ${day === from ? 'rounded-l-full' : ''} ${day === to ? 'rounded-r-full' : ''}`
                  : `rounded-full enabled:hover:bg-line disabled:text-muted/50 ${isBusy ? 'line-through' : ''}`
              }`}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
