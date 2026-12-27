import { kyivDate } from '@alterwear/shared';
import { formatMonth } from '@/shared/lib/format';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Button } from './button';

const shift = (month: string, by: number) => {
  const [year, index] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7);
};

/** Вибраний місяць живе в адресі, без нього показуємо поточний. */
export function useMonth() {
  const { params, update } = useUrlState();
  const value = params.get('month') ?? '';
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(value) ? value : kyivDate().slice(0, 7);
  return { month, setMonth: (next: string) => update({ month: next }) };
}

export function MonthSwitch({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="secondary" aria-label="Попередній місяць" onClick={() => onChange(shift(month, -1))}>
        ←
      </Button>
      <span aria-live="polite" className="min-w-32 text-center sm:min-w-40 font-semibold">
        {formatMonth(month)}
      </span>
      <Button variant="secondary" aria-label="Наступний місяць" onClick={() => onChange(shift(month, 1))}>
        →
      </Button>
    </div>
  );
}
