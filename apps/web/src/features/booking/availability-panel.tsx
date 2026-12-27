import {
  addDays,
  kyivDate,
  rentalDays,
  rentalPeriodIssues,
  type Availability,
  type PartChoice,
  type PeriodCheck,
  type Size,
} from '@alterwear/shared';
import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AvailabilityCalendar, lastDayOf, monthOf } from '@/entities/booking/availability-calendar';
import { availabilityOptions, periodCheckOptions } from '@/entities/booking/queries';
import { usePictureOf } from '@/entities/costume/models';
import { useRules } from '@/entities/rules/rules';
import { formatDate, formatPeriod, formatPrice, plural } from '@/shared/lib/format';

type Variant = PeriodCheck['variants'][number];
type Props = {
  costumeId: number;
  size: Size;
  /** Вибрані деталі. Без кольору підходить будь-який. */
  choices: PartChoice[];
  from: string;
  to: string;
  onDates: (from: string, to: string) => void;
  onVariant: (variant: Variant) => void;
};

const partColors = { free: 'text-good', alternative: 'text-warn', busy: 'text-bad' };
const actionClass = 'min-h-11 rounded-lg border border-line px-4 py-2 text-left font-semibold transition hover:border-ink';

/** Календар доступності комплекту, стан кожної деталі та поради, якщо вибраний період зайнятий. */
export const AvailabilityPanel = ({ costumeId, size, choices, from, to, onDates, onVariant }: Props) => (
  <PeriodPanel
    from={from}
    to={to}
    onDates={onDates}
    calendarOf={(range) => availabilityOptions(costumeId, { size, choices, ...range })}
    checkOf={(period) => periodCheckOptions({ costumeId, size, choices, ...period })}
  >
    {(result, onMove) => <PeriodResult size={size} result={result} period={{ from, to }} onMove={onMove} onVariant={onVariant} />}
  </PeriodPanel>
);

type Range = { from: string; to: string; start?: string };
// Ключі запитів різні, а панелі потрібні лише дані.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query<T> = UseQueryOptions<T, Error, T, any>;
type PanelProps<Result> = Pick<Props, 'from' | 'to' | 'onDates'> & {
  calendarOf: (range: Range) => Query<Availability>;
  checkOf: (period: { from: string; to: string }) => Query<Result>;
  children: (result: Result, onMove: (day: string) => void) => ReactNode;
};

/** Календар, у якому вибирають день видачі й день повернення, а під ним стан вибраного періоду. */
export function PeriodPanel<Result>({ from, to, onDates, calendarOf, checkOf, children }: PanelProps<Result>) {
  const rules = useRules();
  const today = kyivDate();
  const [month, setMonth] = useState(() => monthOf(from > today ? from : today));
  const hasPeriod = Boolean(from && to);
  // Один вибраний день означає, що далі гість вибирає повернення: тоді кожен день показує весь строк.
  const start = hasPeriod && from === to && from >= today ? from : undefined;

  const issue = hasPeriod ? rentalPeriodIssues(from, to, today, rules)[0]?.message : undefined;
  const calendar = useQuery(calendarOf({ from: month, to: lastDayOf(month), start }));
  const check = useQuery({
    ...checkOf({ from, to }),
    enabled: hasPeriod && !issue,
  });
  const result = hasPeriod && !issue ? check.data : undefined;

  const moveTo = (day: string) => {
    onDates(day, addDays(day, rentalDays(from, to) - 1));
    setMonth(monthOf(day));
  };

  return (
    <div>
      <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
        <p className="text-muted">
          {!hasPeriod
            ? 'Натисніть день видачі, потім день повернення.'
            : `${formatPeriod(from, to)}, ${plural(rentalDays(from, to), 'доба', 'доби', 'діб')}`}
        </p>
        {hasPeriod && (
          <button
            type="button"
            className="min-h-11 shrink-0 font-semibold text-accent hover:underline"
            onClick={() => onDates('', '')}
          >
            Скинути
          </button>
        )}
      </div>
      {calendar.isError ? (
        <p role="alert" className="text-accent">
          {calendar.error.message}
        </p>
      ) : (
        <div aria-busy={calendar.isPlaceholderData} className={calendar.data ? '' : 'pointer-events-none opacity-50'}>
          <AvailabilityCalendar
            month={month}
            onMonthChange={setMonth}
            days={calendar.data?.days}
            horizon={addDays(today, rules.horizonDays)}
            from={from}
            to={to}
            onSelect={onDates}
          />
        </div>
      )}

      <div aria-live="polite" className="mt-5">
        {issue ? (
          <p className="text-accent">{issue}</p>
        ) : check.isError && hasPeriod ? (
          <p className="text-accent">{check.error.message}</p>
        ) : result ? (
          <div className={check.isPlaceholderData ? 'opacity-60' : ''}>{children(result, moveTo)}</div>
        ) : hasPeriod ? (
          <p className="text-muted">Перевіряємо кожну річ…</p>
        ) : (
          calendar.data && <MonthParts {...calendar.data} />
        )}
      </div>
    </div>
  );
}

/** Поки дат немає: які деталі й скільки днів зайняті цього місяця. */
function MonthParts({ days, parts }: Availability) {
  const partIsBusy = (date: string) => parts.some(({ busyDates }) => busyDates.includes(date));
  const hasClash = days.some(({ date, status }) => status === 'busy' && !partIsBusy(date));
  return (
    <>
      <p className="font-semibold">Деталі цього місяця</p>
      <ul className="mt-1 divide-y divide-line">
        {parts.map(({ componentId, name, busyDates, alternativeDates }) => (
          <li key={componentId} className="flex flex-wrap justify-between gap-x-4 py-2">
            <span>{name}</span>
            <span className={busyDates.length > 0 ? partColors.busy : partColors.free}>
              {busyDates.length > 0
                ? `зайнято ${plural(busyDates.length, 'день', 'дні', 'днів')}`
                : alternativeDates.length > 0
                  ? `${plural(alternativeDates.length, 'день', 'дні', 'днів')} лише інший колір`
                  : 'вільно щодня'}
            </span>
          </li>
        ))}
      </ul>
      {hasClash && <p className="mt-2 text-sm text-muted">У деякі червоні дні речі вільні, але не поєднуються між собою.</p>}
    </>
  );
}

const titles = {
  free: 'Весь комплект вільний',
  alternative: 'Вільно, але з іншою комплектацією',
  busy: 'На ці дати комплект зайнятий',
};
const ownTitles = {
  free: 'Усі речі вільні разом',
  alternative: 'Разом усі речі на ці дати не взяти',
  busy: 'Разом усі речі на ці дати не взяти',
};

/** Річ, стан якої видно під календарем. */
type CheckedPart = Pick<PeriodCheck['parts'][number], 'componentId' | 'name' | 'status' | 'note'>;
type AnyVariant = { changes: string[]; price: { total: number }; size?: Size };
type ResultProps<V> = {
  /** Порожньо у власному образі: там розмір має кожна річ. */
  size?: Size;
  result: Pick<PeriodCheck, 'status' | 'nearest'> &
    Partial<Pick<PeriodCheck, 'reasons' | 'costumes'>> & { parts: CheckedPart[]; variants: V[] };
  period: { from: string; to: string };
  onMove: (day: string) => void;
  onVariant: (variant: V) => void;
};

export function PeriodResult<V extends AnyVariant>({ size, result, period, onMove, onVariant }: ResultProps<V>) {
  const pictureOf = usePictureOf();
  const { status, parts, reasons = [], nearest, variants, costumes = [] } = result;
  const length = rentalDays(period.from, period.to);
  const isExplained = parts.some((part) => part.status === status);
  return (
    <>
      <p className={`text-lg font-semibold ${partColors[status]}`}>{(size ? titles : ownTitles)[status]}</p>
      <ul className="mt-1 divide-y divide-line">
        {parts.map((part) => (
          <li key={part.componentId} className="flex flex-wrap justify-between gap-x-4 py-2">
            <span>{part.name}</span>
            <span className={partColors[part.status]}>{part.note}</span>
          </li>
        ))}
      </ul>
      {/* Причину, яку вже видно біля деталі, не повторюємо. */}
      {!isExplained && reasons.map((reason) => <p key={reason}>{reason}</p>)}

      {variants.length > 0 && (
        <Advice title={size ? 'Інші комплекти на ці дати' : 'Що взяти замість зайнятого'}>
          {variants.map((variant) => (
            <button
              key={`${variant.size ?? ''}-${variant.changes.join()}`}
              type="button"
              className={`${actionClass} w-full`}
              onClick={() => onVariant(variant)}
            >
              {variant.changes.join(', ') || 'Інше поєднання кольорів'}
              <span className="block font-normal text-muted">{formatPrice(variant.price.total)} разом</span>
            </button>
          ))}
        </Advice>
      )}
      {nearest.length > 0 && (
        <Advice title="Найближчі вільні дати">
          {nearest.map((day) => (
            <button key={day} type="button" className={actionClass} onClick={() => onMove(day)}>
              {formatPeriod(day, addDays(day, length - 1))}
            </button>
          ))}
        </Advice>
      )}
      {costumes.length > 0 && (
        <Advice title="Інші костюми на ці дати">
          {costumes.map((costume) => (
            <Link
              key={costume.id}
              to={`/costumes/${costume.id}?${new URLSearchParams({ ...(size && { size }), ...period })}`}
              className={`${actionClass} flex w-full items-center gap-3`}
            >
              {costume.imageUrl && (
                <img src={pictureOf(costume.imageUrl)} alt="" className="stage aspect-5/6 w-11 rounded-md object-cover" />
              )}
              <span>
                {costume.title}
                <span className="block font-normal text-muted">{formatPrice(costume.dailyPrice)} за добу</span>
              </span>
            </Link>
          ))}
        </Advice>
      )}
      {status === 'busy' && nearest.length + variants.length + costumes.length === 0 && (
        <p className="mt-3">Іншого варіанта після {formatDate(period.from)} теж немає. Спробуйте інший розмір.</p>
      )}
    </>
  );
}

const Advice = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-5">
    <h3 className="mb-2 font-semibold">{title}</h3>
    <div className="flex flex-wrap gap-2">{children}</div>
  </section>
);
