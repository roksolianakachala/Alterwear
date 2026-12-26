import {
  numberFrom,
  returnRequestSchema,
  type KitItem,
  type ManagerBookingDetails,
  type PaymentMethod,
  type ReturnRequest,
} from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { describeItem } from '@/entities/booking/item-text';
import { MethodSelect } from '@/entities/booking/payment-text';
import { api } from '@/shared/api/http';
import { formatPrice, plural } from '@/shared/lib/format';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { CodeScanner } from '@/shared/ui/code-scanner';
import { Field, inputClass } from '@/shared/ui/field';

/** Порожній стан: річ ще не оглянули. */
type Report = { state: '' | 'ok' | 'damaged' | 'lost'; note: string; charge: string };
const UNCHECKED: Report = { state: '', note: '', charge: '' };
/** Порожнє поле: нічого не утримуємо. NaN: ввели не суму. */
const toKopecks = (hryvnias: string) => Math.round((numberFrom(hryvnias) ?? 0) * 100);

type Props = { booking: ManagerBookingDetails; onDone: (booking: ManagerBookingDetails) => void };

/** Менеджер оглядає кожну річ, а сума до повернення рахується одразу. */
export function ReturnForm({ booking, onDone }: Props) {
  const { id, items, daysOverdue, deposit, rentDue } = booking;
  const [reports, setReports] = useState<Record<number, Report>>({});
  const [lateFee, setLateFee] = useState(String(booking.lateFee / 100));
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [error, setError] = useState<string>();

  const reportOf = (item: KitItem) => reports[item.id] ?? UNCHECKED;
  const change = (item: KitItem, changes: Partial<Report>) =>
    setReports((current) => ({ ...current, [item.id]: { ...(current[item.id] ?? UNCHECKED), ...changes } }));

  const request = {
    items: items.map((item) => {
      const { state, note, charge } = reportOf(item);
      return state === 'ok' || state === ''
        ? { itemId: item.id, state: 'ok' as const }
        : { itemId: item.id, state, note, charge: toKopecks(charge) };
    }),
    lateFee: daysOverdue > 0 ? toKopecks(lateFee) : 0,
    rentDue,
    method,
  };
  const unchecked = items.filter((item) => reportOf(item).state === '');
  const scan = (code: string) => {
    const item = items.find((entry) => entry.code === code);
    setError(item ? undefined : `Річ ${code} не з цієї броні`);
    if (item && reportOf(item).state === '') change(item, { state: 'ok' });
  };
  const check = useFormCheck(returnRequestSchema, request);
  // Поки в полі помилка, його суму не рахуємо.
  const withheld = [request.lateFee, ...request.items.map((item) => item.charge ?? 0)].reduce(
    (sum, amount) => (amount > 0 ? sum + amount : sum),
    0,
  );
  const refund = deposit - withheld;
  /** Із доплатою за продовження, якщо її ще не взяли. Від'ємне: гроші бере прокат. */
  const total = refund - rentDue;

  const accept = useMutation({
    mutationFn: (body: ReturnRequest) => api<ManagerBookingDetails>(`/bookings/${id}/return`, { method: 'POST', body }),
    onSuccess: onDone,
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    const message =
      unchecked.length > 0
        ? `Ще не перевірено: ${unchecked.map(({ name }) => name).join(', ')}`
        : refund < 0
          ? `Утримати можна не більше за заставу: ${formatPrice(deposit)}`
          : body
            ? undefined
            : 'Перевірте позначені поля';
    setError(message);
    if (body && !message) accept.mutate(body);
  };

  return (
    <section className="mt-8 panel p-5 sm:p-7">
      <h2 className="text-xl font-sans font-bold">Прийняти повернення</h2>
      <p className="mt-2 text-muted">Скануйте етикетки й оглядайте речі. Пошкоджена піде в ремонт і зникне з каталогу.</p>
      <div className="mt-4">
        <CodeScanner onCode={scan} />
      </div>
      <form onSubmit={submit} onBlur={check.onBlur} noValidate>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {items.map((item, index) => {
            const report = reportOf(item);
            return (
              <li key={item.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>
                    <span className="font-semibold">{item.name}</span>
                    <span className="block text-sm text-muted">{describeItem(item)}</span>
                  </span>
                  <select
                    aria-label={`Стан: ${item.name}`}
                    className={`${inputClass} sm:w-48`}
                    value={report.state}
                    onChange={(event) => change(item, { state: event.target.value as Report['state'] })}
                  >
                    <option value="">Ще не перевірено</option>
                    <option value="ok">Усе гаразд</option>
                    <option value="damaged">Пошкоджено</option>
                    <option value="lost">Втрачено</option>
                  </select>
                </div>
                {(report.state === 'damaged' || report.state === 'lost') && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_10rem]">
                    <Field
                      label={report.state === 'lost' ? 'Примітка' : 'Що пошкоджено'}
                      name={`items.${index}.note`}
                      error={check.errors[`items.${index}.note`]}
                      maxLength={300}
                      value={report.note}
                      onChange={(event) => change(item, { note: event.target.value })}
                    />
                    <Field
                      label="Утримати, грн"
                      name={`items.${index}.charge`}
                      error={check.errors[`items.${index}.charge`]}
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={12}
                      value={report.charge}
                      onChange={(event) => change(item, { charge: event.target.value })}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {daysOverdue > 0 && (
          <div className="mt-4 sm:w-72">
            <Field
              label={`Запізнення на ${plural(daysOverdue, 'день', 'дні', 'днів')}, грн`}
              hint="Пораховано за правилами прокату, можна змінити"
              name="lateFee"
              error={check.errors.lateFee}
              inputMode="decimal"
              autoComplete="off"
              maxLength={12}
              value={lateFee}
              onChange={(event) => setLateFee(event.target.value)}
            />
          </div>
        )}
        <dl className="mt-5 space-y-1" aria-live="polite">
          <div className="flex justify-between gap-4 text-muted">
            <dt>Застава</dt>
            <dd>{formatPrice(deposit)}</dd>
          </div>
          {withheld > 0 && (
            <div className="flex justify-between gap-4 text-muted">
              <dt>Утримати</dt>
              <dd>−{formatPrice(withheld)}</dd>
            </div>
          )}
          {rentDue !== 0 && (
            <div className="flex justify-between gap-4 text-muted">
              <dt>{rentDue > 0 ? 'Доплата за оренду' : 'Зайва оплата оренди'}</dt>
              <dd>
                {rentDue > 0 ? '−' : '+'}
                {formatPrice(Math.abs(rentDue))}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-4 text-xl font-bold">
            <dt>{total < 0 ? 'Узяти з клієнта' : 'Віддати клієнту'}</dt>
            <dd>{formatPrice(Math.abs(total))}</dd>
          </div>
        </dl>
        {(error ?? accept.error?.message) && (
          <p role="alert" className="mt-3 text-accent">
            {error ?? accept.error?.message}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <MethodSelect value={method} onChange={setMethod} />
          <Button type="submit" className="w-full sm:w-auto" disabled={accept.isPending}>
            Прийняти костюм
          </Button>
        </div>
      </form>
    </section>
  );
}
