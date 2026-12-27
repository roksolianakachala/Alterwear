import { discountsSchema, numberFrom, type Discount } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { referencesOptions, useAdminChange } from '@/entities/admin/admin-queries';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Loaded } from '@/shared/ui/loaded';

export function AdminDiscountsPage() {
  usePageTitle('Адмін: знижки');
  const query = useQuery(referencesOptions);
  return (
    <div className="max-w-2xl">
      <h1 className="text-5xl">Знижки за тривалість</h1>
      <p className="mt-3 mb-6 text-muted">
        Діє одна знижка, найбільша за строком. Заставу вона не змінює, а в уже оформлених бронях ціна лишається старою.
      </p>
      <Loaded query={query}>{({ discounts }) => <DiscountsForm saved={discounts} />}</Loaded>
    </div>
  );
}

type Row = { key: number; fromDays: string; percent: string };
const toRows = (discounts: Discount[]): Row[] =>
  discounts.map(({ fromDays, percent }) => ({ key: fromDays, fromDays: String(fromDays), percent: String(percent) }));

function DiscountsForm({ saved }: { saved: Discount[] }) {
  const [rows, setRows] = useState(() => toRows(saved));
  const check = useFormCheck(
    discountsSchema,
    rows.map(({ fromDays, percent }) => ({ fromDays: numberFrom(fromDays), percent: numberFrom(percent) })),
  );
  const save = useAdminChange();
  const change = (next: Row[]) => {
    setRows(next);
    save.reset();
  };
  const update = (key: number, changes: Partial<Row>) =>
    change(rows.map((row) => (row.key === key ? { ...row, ...changes } : row)));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    if (body) save.mutate({ path: '/discounts', method: 'PUT', body });
  };
  const message = check.errors.form ?? save.error?.message ?? (check.hasErrors ? 'Перевірте позначені поля' : undefined);
  return (
    <form onSubmit={submit} onBlur={check.onBlur} noValidate className="space-y-4">
      {rows.length === 0 && <p>Знижок немає, ціна за кожну добу однакова.</p>}
      {rows.map((row, index) => (
        <div key={row.key} className="grid grid-cols-[1fr_1fr_auto] items-start gap-3">
          <Field
            label="Від скількох діб"
            name={`${index}.fromDays`}
            inputMode="numeric"
            maxLength={3}
            error={check.errors[`${index}.fromDays`]}
            value={row.fromDays}
            onChange={(event) => update(row.key, { fromDays: event.target.value })}
          />
          <Field
            label="Знижка, %"
            name={`${index}.percent`}
            inputMode="numeric"
            maxLength={3}
            error={check.errors[`${index}.percent`]}
            value={row.percent}
            onChange={(event) => update(row.key, { percent: event.target.value })}
          />
          <button
            type="button"
            className="mt-6.5 min-h-11 font-semibold text-accent hover:underline"
            onClick={() => change(rows.filter(({ key }) => key !== row.key))}
          >
            Прибрати
          </button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={save.isPending}>
          Зберегти знижки
        </Button>
        <Button variant="secondary" onClick={() => change([...rows, { key: Date.now(), fromDays: '', percent: '' }])}>
          Додати
        </Button>
        <p role="status" className={message ? 'text-accent' : 'text-muted'}>
          {message ?? (save.isSuccess ? 'Збережено' : '')}
        </p>
      </div>
    </form>
  );
}
