import { ANALYTICS_PERIODS, type Analytics } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { analyticsOptions } from '@/entities/booking/manager-queries';
import { locale } from '@/shared/i18n/language';
import { translate } from '@/shared/i18n/translate';
import { formatMonth, formatPrice, plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Button } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

const BAR = 'var(--color-accent)';
const axis = { stroke: 'var(--color-line)', tick: { fill: 'var(--color-muted)', fontSize: 14 }, tickLine: false } as const;
const percent = (value: number) => `${value.toLocaleString(locale)}%`;

export function ManagerAnalyticsPage() {
  usePageTitle('Кабінет: аналітика');
  const { params, update } = useUrlState();
  const months = ANALYTICS_PERIODS.find((period) => String(period) === params.get('months')) ?? 6;
  const { data, error, refetch } = useQuery(analyticsOptions(String(months)));

  return (
    <>
      <h1 className="text-5xl">Аналітика</h1>
      {error ? (
        <Message title="Дані не завантажились" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : !data ? (
        <p role="status" className="mt-6 text-muted">
          Рахуємо…
        </p>
      ) : (
        <>
          <Today today={data.today} />
          <div className="mt-10 flex flex-wrap items-center gap-2">
            <span className="mr-2 font-semibold">Період</span>
            {ANALYTICS_PERIODS.map((period) => (
              <button
                key={period}
                type="button"
                aria-pressed={period === months}
                onClick={() => update({ months: String(period) })}
                className="min-h-11 rounded-full border border-line bg-surface px-5 font-semibold transition hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ground"
              >
                {plural(period, 'місяць', 'місяці', 'місяців')}
              </button>
            ))}
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <Revenue revenue={data.revenue} />
            <Occupancy occupancy={data.occupancy} />
            <CostumeList title="Популярні костюми" note="П’ять костюмів, які брали найчастіше" costumes={data.topCostumes} />
            <CostumeList
              title="Найприбутковіші костюми"
              note="Оренда разом з утриманим за пошкодження й запізнення"
              costumes={data.profitable}
            />
            <Themes themes={data.themes} />
            <Outcomes outcomes={data.outcomes} />
            <Care damages={data.damages} replacements={data.replacements} />
          </div>
        </>
      )}
    </>
  );
}

function Today({ today }: { today: Analytics['today'] }) {
  const tiles = [
    { label: 'Чекають рішення', value: today.pending, to: '/manager/bookings' },
    { label: 'Видати сьогодні', value: today.toIssue, to: '/manager/bookings?tab=confirmed' },
    { label: 'На руках', value: today.issued, to: '/manager/bookings?tab=issued' },
    { label: 'Прострочено', value: today.overdue, to: '/manager/bookings?tab=issued', isAlert: today.overdue > 0 },
    { label: 'Речей у ремонті', value: today.inRepair, to: '/manager/items?state=repair' },
  ];
  return (
    <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {tiles.map((tile) => (
        <li key={tile.label}>
          <Link to={tile.to} className="block h-full rounded-2xl bg-surface p-4 transition hover:bg-line">
            <span className={`block text-3xl font-bold ${tile.isAlert ? 'text-accent' : ''}`}>{tile.value}</span>
            <span className="text-muted">{tile.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Card({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-3xl bg-surface p-5 sm:p-7">
      <h2 className="text-xl font-sans font-bold">{title}</h2>
      <p className="mt-1 mb-5 text-sm text-muted">{note}</p>
      {children}
    </section>
  );
}

const Empty = () => <p className="py-10 text-center text-muted">За цей період оренд ще не було.</p>;

function ChartTooltip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 shadow-sm">
      <p className="font-semibold">{title}</p>
      <p className="text-muted">{children}</p>
    </div>
  );
}

function Revenue({ revenue }: { revenue: Analytics['revenue'] }) {
  const total = revenue.reduce((sum, row) => sum + row.total, 0);
  return (
    <Card title={`Дохід: ${formatPrice(total)}`} note="Видані й повернені костюми, без застав, за місяцем видачі">
      {total === 0 ? (
        <Empty />
      ) : (
        <>
          <div aria-hidden="true">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={revenue} margin={{ left: 8, right: 8, top: 8 }} accessibilityLayer={false}>
                <CartesianGrid vertical={false} stroke="var(--color-line)" />
                <XAxis
                  dataKey="month"
                  interval="equidistantPreserveStart"
                  tickFormatter={(month: string) => formatMonth(month, 'short')}
                  {...axis}
                />
                <YAxis width={76} axisLine={false} tickFormatter={formatPrice} {...axis} />
                <Tooltip
                  cursor={{ fill: 'var(--color-ground)' }}
                  content={({ payload }) => {
                    const row = payload?.[0]?.payload as Analytics['revenue'][number] | undefined;
                    return row ? (
                      <ChartTooltip title={formatMonth(row.month)}>
                        {formatPrice(row.total)}, {plural(row.bookings, 'оренда', 'оренди', 'оренд')}
                      </ChartTooltip>
                    ) : null;
                  }}
                />
                <Bar dataKey="total" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <DataTable
            head={['Місяць', 'Дохід', 'Оренди']}
            rows={revenue.map((row) => [formatMonth(row.month), formatPrice(row.total), row.bookings])}
          />
        </>
      )}
    </Card>
  );
}

type BarRow = { name: string; value: number; details: string };

/** Горизонтальні смуги з підписом: для назв, які не вміщаються під стовпчиками. */
function Bars({ rows, format }: { rows: BarRow[]; format: (value: number) => string }) {
  return (
    <div aria-hidden="true">
      <ResponsiveContainer width="100%" height={rows.length * 36 + 8}>
        <BarChart data={rows} layout="vertical" margin={{ right: 56 }} accessibilityLayer={false}>
          <XAxis type="number" hide domain={[0, 'dataMax']} />
          <YAxis type="category" dataKey="name" tickFormatter={translate} width={150} axisLine={false} {...axis} />
          <Tooltip
            cursor={{ fill: 'var(--color-ground)' }}
            content={({ payload }) => {
              const row = payload?.[0]?.payload as BarRow | undefined;
              return row ? <ChartTooltip title={row.name}>{row.details}</ChartTooltip> : null;
            }}
          />
          <Bar dataKey="value" fill={BAR} radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
            <LabelList dataKey="value" position="right" fill="var(--color-ink)" formatter={(value) => format(Number(value))} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Occupancy({ occupancy }: { occupancy: Analytics['occupancy'] }) {
  const used = occupancy.filter((row) => row.percent > 0);
  return (
    <Card title="Завантаженість" note="Частка днів, коли речі були в оренді. До 10 найпопулярніших видів">
      {used.length === 0 ? (
        <Empty />
      ) : (
        <>
          <Bars
            format={percent}
            rows={used.map(({ name, percent: value, items }) => ({
              name,
              value,
              details: `${percent(value)}, ${plural(items, 'річ', 'речі', 'речей')} на складі`,
            }))}
          />
          <DataTable
            head={['Вид речі', 'Завантаженість', 'Речей']}
            rows={used.map((row) => [row.name, percent(row.percent), row.items])}
          />
        </>
      )}
    </Card>
  );
}

function Themes({ themes }: { themes: Analytics['themes'] }) {
  return (
    <Card title="Популярні тематики" note="Кількість оренд. Костюм може належати до кількох тематик">
      {themes.length === 0 ? (
        <Empty />
      ) : (
        <>
          <Bars
            format={String}
            rows={themes.map(({ name, bookings, total }) => ({
              name,
              value: bookings,
              details: `${plural(bookings, 'оренда', 'оренди', 'оренд')}, ${formatPrice(total)}`,
            }))}
          />
          <DataTable
            head={['Тематика', 'Оренди', 'Дохід']}
            rows={themes.map((row) => [row.name, row.bookings, formatPrice(row.total)])}
          />
        </>
      )}
    </Card>
  );
}

function Outcomes({ outcomes }: { outcomes: Analytics['outcomes'] }) {
  const { all, cancelledByClient, cancelledByManager, rejected, expired } = outcomes;
  const failed = cancelledByClient + cancelledByManager + rejected + expired;
  const share = (count: number) => `${count} (${percent(Math.round((count / all) * 100))})`;
  return (
    <Card title="Скасування" note={`Усього за період створено ${plural(all, 'бронь', 'броні', 'броней')}`}>
      {all === 0 ? (
        <Empty />
      ) : (
        <Facts
          rows={[
            ['Скасував клієнт', share(cancelledByClient)],
            ['Скасував прокат', share(cancelledByManager)],
            ['Відхилено', share(rejected)],
            ['Резерв минув', share(expired)],
            ['Разом не відбулося', share(failed)],
          ]}
        />
      )}
    </Card>
  );
}

function Care({ damages, replacements }: Pick<Analytics, 'damages' | 'replacements'>) {
  return (
    <Card title="Пошкодження й заміни" note="Пошкодження за датою повернення, заміни за датою пропозиції">
      <Facts
        rows={[
          ['Пошкоджено речей', damages.damaged],
          ['Втрачено речей', damages.lost],
          ['Утримано за речі', formatPrice(damages.charged)],
          ['Запропоновано замін', replacements.all],
          ['Клієнт погодився', replacements.accepted],
          ['Клієнт відмовився', replacements.declined],
        ]}
      />
      {damages.items.length > 0 && (
        <p className="mt-4 text-muted">
          Найчастіше псуються: {damages.items.map(({ name, count }) => `${name.toLowerCase()} (${count})`).join(', ')}.
        </p>
      )}
    </Card>
  );
}

function Facts({ rows }: { rows: [string, string | number][] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-2.5">
          <dt>{label}</dt>
          <dd className="font-semibold whitespace-nowrap">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

type CostumeListProps = { title: string; note: string; costumes: Analytics['topCostumes'] };

function CostumeList({ title, note, costumes }: CostumeListProps) {
  return (
    <Card title={title} note={note}>
      {costumes.length === 0 ? (
        <Empty />
      ) : (
        <ol className="divide-y divide-line">
          {costumes.map((costume) => (
            <li key={costume.id} className="flex justify-between gap-4 py-3">
              <Link to={`/costumes/${costume.id}`} className="font-semibold hover:underline">
                {costume.title}
              </Link>
              <span className="text-right text-muted">
                {plural(costume.bookings, 'оренда', 'оренди', 'оренд')}, {formatPrice(costume.total)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/** Ті самі числа таблицею: для читача екрана й для тих, кому графік незручний. */
function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm text-muted">Показати таблицею</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {head.map((title) => (
                <th key={title} scope="col" className="py-1.5 pr-3">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]} className="border-t border-line">
                {row.map((cell, index) => (
                  <td key={head[index]} className="py-1.5 pr-3">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
