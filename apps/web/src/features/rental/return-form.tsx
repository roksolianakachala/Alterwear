import {
  rentalDays,
  returnRequestSchema,
  type KitItem,
  type ManagerBookingDetails,
  type ReturnRequest,
} from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { describeItem } from '@/entities/booking/item-text';
import { api } from '@/shared/api/http';
import { formatPrice, plural } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { Field, inputClass } from '@/shared/ui/field';

type Report = { state: 'ok' | 'damaged' | 'lost'; note: string; charge: string };
const FINE: Report = { state: 'ok', note: '', charge: '' };
const toKopecks = (hryvnias: string) => Math.round(Number(hryvnias || 0) * 100);

type Props = { booking: ManagerBookingDetails; onDone: (booking: ManagerBookingDetails) => void };

/** Менеджер оглядає кожну річ, а сума до повернення рахується одразу. */
export function ReturnForm({ booking, onDone }: Props) {
  const { id, items, daysOverdue, deposit, totalPrice, startDate, endDate } = booking;
  // Підказка: за кожен день запізнення звичайна ціна доби. Менеджер може змінити.
  const suggestedFee = Math.min(deposit, Math.round(totalPrice / rentalDays(startDate, endDate)) * daysOverdue);
  const [reports, setReports] = useState<Record<number, Report>>({});
  const [lateFee, setLateFee] = useState(String(suggestedFee / 100));
  const [error, setError] = useState<string>();

  const reportOf = (item: KitItem) => reports[item.id] ?? FINE;
  const change = (item: KitItem, changes: Partial<Report>) =>
    setReports((current) => ({ ...current, [item.id]: { ...(current[item.id] ?? FINE), ...changes } }));

  const request = {
    items: items.map((item) => {
      const { state, note, charge } = reportOf(item);
      return state === 'ok' ? { itemId: item.id, state } : { itemId: item.id, state, note, charge: toKopecks(charge) };
    }),
    lateFee: daysOverdue > 0 ? toKopecks(lateFee) : 0,
  };
  const withheld = request.items.reduce((sum, item) => sum + (item.charge ?? 0), request.lateFee);
  const refund = deposit - withheld;

  const accept = useMutation({
    mutationFn: (body: ReturnRequest) => api<ManagerBookingDetails>(`/bookings/${id}/return`, { method: 'POST', body }),
    onSuccess: onDone,
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = returnRequestSchema.safeParse(request);
    const message = refund < 0 ? 'Утримати можна не більше за заставу' : parsed.error?.issues[0]?.message;
    setError(message);
    if (parsed.success && !message) accept.mutate(parsed.data);
  };

  return (
    <form onSubmit={submit} noValidate className="mt-8 rounded-3xl bg-surface p-5 sm:p-7">
      <h2 className="text-xl font-sans font-bold">Прийняти повернення</h2>
      <p className="mt-2 text-muted">Огляньте кожну річ. Пошкоджена піде в ремонт і зникне з каталогу.</p>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {items.map((item) => {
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
                  <option value="ok">Усе гаразд</option>
                  <option value="damaged">Пошкоджено</option>
                  <option value="lost">Втрачено</option>
                </select>
              </div>
              {report.state !== 'ok' && (
                <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_10rem]">
                  <Field
                    label={report.state === 'lost' ? 'Примітка' : 'Що пошкоджено'}
                    maxLength={300}
                    value={report.note}
                    onChange={(event) => change(item, { note: event.target.value })}
                  />
                  <Field
                    label="Утримати, грн"
                    type="number"
                    inputMode="decimal"
                    min={0}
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
            hint="Підказка: звичайна ціна за кожен день"
            type="number"
            inputMode="decimal"
            min={0}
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
        <div className="flex justify-between gap-4 text-xl font-bold">
          <dt>Віддати клієнту</dt>
          <dd>{formatPrice(Math.max(0, refund))}</dd>
        </div>
      </dl>
      {(error ?? accept.error?.message) && (
        <p role="alert" className="mt-3 text-accent">
          {error ?? accept.error?.message}
        </p>
      )}
      <Button type="submit" className="mt-5 w-full sm:w-auto" disabled={accept.isPending}>
        Прийняти костюм
      </Button>
    </form>
  );
}
