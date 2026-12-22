import type { Size, SizeChartRow } from '@alterwear/shared';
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

/** marked: розмір, який варто виділити. */
export function SizeTable({ marked }: { marked?: Size | null }) {
  const { data } = useQuery(sizeChartOptions);
  if (!data) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm tabular-nums sm:text-base">
        <caption className="pb-2 text-left text-sm text-muted">Мірки в сантиметрах</caption>
        <thead className="text-muted">
          <tr>
            <th className="py-2 pr-3 font-semibold">Розмір</th>
            {columns.map(({ key, label }) => (
              <th key={key} className="py-2 pr-3 font-semibold">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-y border-line">
          {data.map((row) => (
            <tr key={row.size} className={row.size === marked ? 'text-accent' : ''}>
              <th className="py-2.5 pr-3 font-bold">{row.size}</th>
              {columns.map(({ key }) => (
                <td key={key} className="py-2.5 pr-3 whitespace-nowrap">
                  {row[key].min}–{row[key].max}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
