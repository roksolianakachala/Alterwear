import type { Overview } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { DecisionList } from '@/entities/booking/decision-list';
import { exceptionsOptions, overviewOptions } from '@/entities/booking/manager-queries';
import { ExceptionList } from '@/features/rental/exception-list';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Loaded } from '@/shared/ui/loaded';

/** Центр моніторингу: система працює сама, а тут видно, де потрібна людина. */
export function ManagerOverviewPage() {
  usePageTitle('Кабінет: огляд');
  const overview = useQuery(overviewOptions);
  const exceptions = useQuery(exceptionsOptions('open', '1'));
  return (
    <>
      <h1 className="mb-6 text-5xl">Огляд</h1>
      <Loaded query={overview}>
        {({ today, automation, decisions, openExceptions }) => (
          <div className="space-y-10">
            <Today today={today} />
            <section>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6">
                <h2 className="text-3xl">Потребують вашого рішення</h2>
                <Link to="/manager/exceptions" className="flex min-h-11 items-center font-semibold underline">
                  Усі винятки
                </Link>
              </div>
              {openExceptions === 0 ? (
                <p className="rounded-3xl bg-surface p-5">Нічого не потрібно: система справляється сама.</p>
              ) : (
                <Loaded query={exceptions}>{({ items }) => <ExceptionList items={items} />}</Loaded>
              )}
            </section>
            <Automation data={automation} />
            <section>
              <h2 className="mb-4 text-3xl">Останні автоматичні рішення</h2>
              {decisions.length === 0 ? <p className="text-muted">Рішень ще немає.</p> : <DecisionList items={decisions} />}
            </section>
          </div>
        )}
      </Loaded>
    </>
  );
}

function Today({ today }: { today: Overview['today'] }) {
  const tiles = [
    { label: 'Видати сьогодні', value: today.toIssue, to: '/manager/bookings?tab=confirmed' },
    { label: 'Прийняти сьогодні', value: today.toReturn, to: '/manager/bookings?tab=issued' },
    { label: 'Запізнюються', value: today.overdue, to: '/manager/bookings?tab=issued', isAlarm: today.overdue > 0 },
    { label: 'Заявки на пошиття', value: today.tailoring, to: '/manager/orders', isAlarm: today.tailoring > 0 },
    { label: 'На чистці', value: today.cleaning, to: '/manager/items?state=cleaning' },
    { label: 'У ремонті', value: today.repair, to: '/manager/items?state=repair' },
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map(({ label, value, to, isAlarm }) => (
        <li key={label}>
          <Link to={to} className="block h-full rounded-3xl border border-line bg-surface p-5 transition hover:border-ink">
            <span className={`block text-4xl font-bold ${isAlarm ? 'text-accent' : ''}`}>{value}</span>
            <span className="text-muted">{label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Automation({ data }: { data: Overview['automation'] }) {
  const confirmed = data.confirmedAuto + data.confirmedManually;
  const rows = [
    {
      label: 'Броней підтверджено без людини',
      value: confirmed > 0 ? `${data.confirmedAuto} з ${confirmed}` : 'ще не було',
    },
    { label: 'Замінено речей', value: data.replacedAuto },
    { label: 'Продовжено оренд', value: data.extendedAuto },
    { label: 'Закрито прострочених резервів і броней', value: data.closedAuto },
    { label: 'Передано працівникам', value: data.exceptions },
  ];
  return (
    <section>
      <h2 className="mb-4 text-3xl">Автоматично за 30 днів</h2>
      <dl className="divide-y divide-line rounded-3xl bg-surface px-5">
        {rows.map(({ label, value }) => (
          <div key={label} className="flex justify-between gap-4 py-3">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
