import { ageOf, audienceOf, type Audience, type Size, type SizeChartRow } from '@alterwear/shared';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

const sizeChartOptions = queryOptions({
  queryKey: ['size-chart'],
  queryFn: ({ signal }) => api<SizeChartRow[]>('/size-chart', { signal }),
  staleTime: Infinity,
});
const columns = [
  { key: 'height', label: 'Зріст' },
  { key: 'chest', label: 'Груди' },
  { key: 'waist', label: 'Талія' },
  { key: 'hips', label: 'Стегна' },
] as const;

type Props = {
  audience: Audience;
  /** Розмір, який варто виділити. */
  marked?: Size | null | undefined;
  /** Розміри, які можна вибрати просто в таблиці. */
  sizes?: readonly Size[];
  onPick?: (size: Size) => void;
};

/** Розмірна сітка: доросла або дитяча, де поруч із розміром стоїть вік. */
export function SizeTable({ audience, marked, sizes, onPick }: Props) {
  const { data } = useQuery(sizeChartOptions);
  if (!data) return null;
  const rows = data.filter(({ size }) => audienceOf(size) === audience);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm tabular-nums sm:text-base">
        <caption className="pb-2 text-left text-sm text-muted">Мірки в сантиметрах</caption>
        <thead className="text-muted">
          <tr>
            <th className="py-2 pr-2 sm:pr-3 font-semibold">Розмір</th>
            {audience === 'child' && <th className="py-2 pr-2 sm:pr-3 font-semibold max-sm:hidden">Вік</th>}
            {columns.map(({ key, label }) => (
              <th key={key} className="py-2 pr-2 sm:pr-3 font-semibold">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-y border-line">
          {rows.map((row) => (
            <tr key={row.size} className={row.size === marked ? 'text-accent' : ''}>
              <th className="py-2.5 pr-2 sm:pr-3 font-bold whitespace-nowrap">
                {onPick && sizes?.includes(row.size) ? (
                  <button
                    type="button"
                    aria-label={`Вибрати розмір ${row.size}`}
                    aria-pressed={row.size === marked}
                    onClick={() => onPick(row.size)}
                    className="-my-2.5 block min-h-11 min-w-11 text-left underline underline-offset-4"
                  >
                    {row.size}
                  </button>
                ) : (
                  row.size
                )}
                {/* На телефоні для окремого стовпця мало місця. */}
                {audience === 'child' && <span className="block text-xs font-normal sm:hidden">{ageOf(row.size)}</span>}
              </th>
              {audience === 'child' && <td className="py-2.5 pr-2 sm:pr-3 whitespace-nowrap max-sm:hidden">{ageOf(row.size)}</td>}
              {columns.map(({ key }) => (
                <td key={key} className="py-2.5 pr-2 sm:pr-3 whitespace-nowrap">
                  {row[key].min}–{row[key].max}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {audience === 'child' && (
        <p className="mt-2 text-sm text-muted">Обирайте за зростом, вік лише для орієнтиру. Від 16 років діє доросла таблиця.</p>
      )}
    </div>
  );
}
