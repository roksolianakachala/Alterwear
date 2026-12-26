import { kyivDate, type Calendar } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { calendarOptions } from '@/entities/booking/manager-queries';
import { formatPeriod } from '@/shared/lib/format';
import { translate } from '@/shared/i18n/translate';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Loaded } from '@/shared/ui/loaded';
import { Message } from '@/shared/ui/message';
import { MonthSwitch, useMonth } from '@/shared/ui/month-switch';

type Booking = Calendar[number]['bookings'][number];
const statuses: Record<Booking['status'], { label: string; className: string }> = {
  pending: { label: 'Чекає рішення', className: 'border border-accent bg-ground text-accent' },
  confirmed: { label: 'Підтверджено', className: 'bg-good text-ground' },
  issued: { label: 'Видано', className: 'bg-ink text-ground' },
  returned: { label: 'Повернено', className: 'bg-line text-ink' },
};

export function ManagerCalendarPage() {
  usePageTitle('Кабінет: календар');
  const { month, setMonth } = useMonth();
  const query = useQuery(calendarOptions(month));
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-5xl">Календар</h1>
        <MonthSwitch month={month} onChange={setMonth} />
      </div>
      <Loaded query={query}>
        {(rows) => (rows.length === 0 ? <Message title="Цього місяця броней немає" /> : <Month month={month} rows={rows} />)}
      </Loaded>
    </>
  );
}

/** Броні, які перетинаються, розкладає на окремі рядки. */
function lanesOf(bookings: Booking[]): Booking[][] {
  const lanes: Booking[][] = [];
  for (const booking of bookings) {
    const lane = lanes.find((entries) => entries.at(-1)!.endDate < booking.startDate);
    if (lane) lane.push(booking);
    else lanes.push([booking]);
  }
  return lanes;
}

function Month({ month, rows }: { month: string; rows: Calendar }) {
  const [year, index] = month.split('-').map(Number) as [number, number];
  const length = new Date(Date.UTC(year, index, 0)).getUTCDate();
  const today = kyivDate();
  const columns = { gridTemplateColumns: `repeat(${length}, minmax(2rem, 1fr))` };
  const dayOf = (date: string) => (date.slice(0, 7) < month ? 1 : date.slice(0, 7) > month ? length : Number(date.slice(8)));

  return (
    <>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {Object.values(statuses).map(({ label, className }) => (
          <li key={label} className="flex items-center gap-2">
            <span className={`size-4 rounded ${className}`} />
            {label}
          </li>
        ))}
      </ul>
      <div
        className="overflow-x-auto rounded-3xl bg-surface p-4"
        tabIndex={0}
        role="region"
        aria-label="Зайнятість костюмів за днями"
      >
        <div className="min-w-max">
          <div className="grid text-center text-sm" style={columns}>
            {Array.from({ length }, (_, day) => {
              const date = `${month}-${String(day + 1).padStart(2, '0')}`;
              const isWeekend = [0, 6].includes(new Date(date).getUTCDay());
              return (
                <span
                  key={date}
                  className={`py-1 ${date === today ? 'rounded bg-accent font-bold text-ground' : isWeekend ? 'text-accent-light' : 'text-muted'}`}
                >
                  {day + 1}
                </span>
              );
            })}
          </div>
          {rows.map(({ costumeId, title, bookings }) => (
            <section key={costumeId} className="border-t border-line py-2">
              <h2 className="sticky left-0 w-max font-sans text-base font-semibold">{title}</h2>
              {lanesOf(bookings).map((lane) => (
                <div key={lane[0]!.id} className="mt-1 grid" style={columns}>
                  {lane.map((booking) => {
                    const { label, className } = statuses[booking.status];
                    const details = `Бронь №${booking.id}, ${formatPeriod(booking.startDate, booking.endDate)}, ${label.toLowerCase()}`;
                    return (
                      <Link
                        key={booking.id}
                        to={`/manager/bookings/${booking.id}`}
                        title={translate(details)}
                        aria-label={details}
                        style={{ gridColumn: `${dayOf(booking.startDate)} / ${dayOf(booking.endDate) + 1}` }}
                        className={`mx-px flex min-h-9 items-center justify-center overflow-hidden rounded px-1 text-sm font-semibold whitespace-nowrap hover:opacity-80 ${className}`}
                      >
                        {booking.id}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
