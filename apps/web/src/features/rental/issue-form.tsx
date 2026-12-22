import type { ManagerBookingDetails, PaymentMethod } from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { describeItem } from '@/entities/booking/item-text';
import { MethodSelect } from '@/entities/booking/payment-text';
import { api } from '@/shared/api/http';
import { formatPrice } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { CodeScanner } from '@/shared/ui/code-scanner';

type Props = { booking: ManagerBookingDetails; onDone: (booking: ManagerBookingDetails) => void };

/** Менеджер звіряє кожну річ за кодом і приймає гроші. Без цього костюм не видати. */
export function IssueForm({ booking: { id, items, rentDue, deposit }, onDone }: Props) {
  const [checked, setChecked] = useState<string[]>([]);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [error, setError] = useState<string>();
  const issue = useMutation({
    mutationFn: () => api<ManagerBookingDetails>(`/bookings/${id}/issue`, { method: 'POST', body: { codes: checked, method } }),
    onSuccess: onDone,
  });
  const check = (code: string) => {
    issue.reset();
    if (!items.some((item) => item.code === code)) return setError(`Річ ${code} не з цієї броні`);
    setError(undefined);
    setChecked((current) => [...new Set([...current, code])]);
  };
  const left = items.filter(({ code }) => !checked.includes(code)).length;
  const message = error ?? issue.error?.message;

  return (
    <section className="mt-6 rounded-3xl bg-surface p-5 sm:p-7">
      <h2 className="text-xl font-sans font-bold">Видача</h2>
      <p className="mt-2 mb-4 text-muted">Відскануйте етикетку на кожній речі або введіть код із бирки.</p>
      <CodeScanner onCode={check} />
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {items.map((item) => {
          const isChecked = checked.includes(item.code);
          return (
            <li key={item.id} className="flex items-center justify-between gap-4 py-3">
              <span>
                <span className="font-semibold">{item.name}</span>
                <span className="block text-sm text-muted">{describeItem(item)}</span>
              </span>
              <span className={`text-right font-semibold ${isChecked ? 'text-emerald-400' : 'text-muted'}`}>
                {isChecked ? '✓ Перевірено' : 'Чекає перевірки'}
              </span>
            </li>
          );
        })}
      </ul>
      <dl className="mt-5 space-y-1">
        <Line label="Оренда" value={rentDue > 0 ? formatPrice(rentDue) : 'сплачено'} />
        <Line label="Застава" value={formatPrice(deposit)} />
        <div className="text-xl font-bold">
          <Line label="Узяти з клієнта" value={formatPrice(rentDue + deposit)} />
        </div>
      </dl>
      {message && (
        <p role="alert" className="mt-3 text-accent">
          {message}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <MethodSelect value={method} onChange={setMethod} />
        <Button disabled={left > 0 || issue.isPending} onClick={() => issue.mutate()}>
          Гроші отримано, видати
        </Button>
        {left > 0 && <p className="text-muted">Лишилося перевірити: {left}</p>}
      </div>
    </section>
  );
}

const Line = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-4">
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);
