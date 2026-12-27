import { clientReasonSchema, kyivDate, type BookingStatus, type KitItem, type ManagerBookingDetails } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { DecisionList } from '@/entities/booking/decision-list';
import { ItemPrice } from '@/entities/booking/item-price';
import { describeItem, problemLabels } from '@/entities/booking/item-text';
import { managerBookingOptions, managerKey } from '@/entities/booking/manager-queries';
import { SettlementSummary } from '@/entities/booking/settlement-summary';
import { StatusBadge } from '@/entities/booking/status-badge';
import { Alternatives } from '@/features/rental/alternatives';
import { BookingPayments } from '@/features/rental/booking-payments';
import { IssueForm } from '@/features/rental/issue-form';
import { ReplacementForm } from '@/features/rental/replacement-form';
import { RequestDecision } from '@/features/rental/request-decision';
import { ReturnForm } from '@/features/rental/return-form';
import { api } from '@/shared/api/http';
import { formatDate, formatDateTime, formatPeriod, formatPrice, plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Message } from '@/shared/ui/message';

const historyLabels: Record<BookingStatus, string> = {
  hold: 'Зарезервовано',
  pending: 'Потребує рішення',
  confirmed: 'Підтверджено',
  issued: 'Видано',
  returned: 'Повернено',
  cancelled: 'Скасовано',
  rejected: 'Відхилено',
  expired: 'Резерв минув',
};
const replacementLabels = {
  pending: 'чекає на клієнта',
  accepted: 'клієнт погодився',
  declined: 'клієнт відмовився',
  cancelled: 'відкликано',
};

export function ManagerBookingPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const options = managerBookingOptions(id);
  const { data: booking, error, refetch } = useQuery(options);
  const [replacing, setReplacing] = useState<number | null>(null);
  usePageTitle(`Кабінет: бронь №${id}`);

  const show = (updated: ManagerBookingDetails) => {
    queryClient.setQueryData(options.queryKey, updated);
    setReplacing(null);
    void queryClient.invalidateQueries({ queryKey: managerKey });
  };
  const action = useMutation({
    mutationFn: async (run: () => Promise<unknown>) => {
      await run();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: managerKey }),
  });
  const [refusing, setRefusing] = useState(false);
  const setStatus = (status: 'confirmed' | 'rejected' | 'cancelled', reason = '') =>
    action.mutate(() => api(`/bookings/${id}/status`, { method: 'PATCH', body: { status, reason } }));

  if (error && !booking) {
    return (
      <Message title="Бронь не завантажилась" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
        {error.message}
      </Message>
    );
  }
  if (!booking)
    return (
      <p role="status" className="text-muted">
        Завантажуємо бронь…
      </p>
    );

  const { status, customer, measurements, costume, items, problems, replacements, daysOverdue, startDate, endDate } = booking;
  const isReplaceable = status === 'pending' || status === 'confirmed';
  const today = kyivDate();
  const canIssue = status === 'confirmed' && today >= startDate && today <= endDate;
  const problemOf = (item: KitItem) => problems.find((entry) => entry.itemId === item.id)?.problem;

  return (
    <div className="max-w-4xl">
      <Link to="/manager/bookings" className="text-muted hover:underline">
        ← Усі бронювання
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-5xl">Бронь №{booking.id}</h1>
        <StatusBadge status={status} />
      </div>
      {daysOverdue > 0 && (
        <p className="mt-4 font-semibold text-accent">Клієнт запізнюється на {plural(daysOverdue, 'день', 'дні', 'днів')}</p>
      )}

      <dl className="mt-6 grid gap-x-10 gap-y-5 panel p-5 sm:grid-cols-2 sm:p-7">
        <Fact label="Клієнт">
          {customer.fullName && <span className="block">{customer.fullName}</span>}
          <a href={`mailto:${customer.email}`} className="break-all underline">
            {customer.email}
          </a>
          {customer.phone && (
            <a href={`tel:${customer.phone}`} className="block underline">
              {customer.phone}
            </a>
          )}
        </Fact>
        <Fact label="Костюм">
          {booking.tailoring ? (
            <Link to={`/manager/orders/${booking.tailoring.id}`} className="underline">
              {costume.title}, пошиття №{booking.tailoring.id}
            </Link>
          ) : costume.id === null ? (
            <>
              {costume.title}
              <span className="block text-base text-muted">Власний образ із речей різних костюмів</span>
            </>
          ) : (
            <Link to={`/costumes/${costume.id}`} className="underline">
              {costume.title}
            </Link>
          )}
        </Fact>
        {booking.family && (
          <Fact label="Сімейне замовлення">
            {booking.family.title}
            {booking.family.bookings
              .filter(({ id }) => id !== booking.id)
              .map((other) => (
                <Link
                  key={other.id}
                  to={`/manager/bookings/${other.id}`}
                  className="flex flex-wrap items-center gap-x-3 py-1 text-base"
                >
                  <span className="underline">
                    №{other.id} {other.title}
                  </span>
                  <StatusBadge status={other.status} />
                </Link>
              ))}
          </Fact>
        )}
        <Fact label="Строк">
          {formatPeriod(startDate, endDate)}
          {booking.size && `, розмір ${booking.size}`}
        </Fact>
        <Fact label="Оплата та застава">
          {formatPrice(booking.totalPrice)} + {formatPrice(booking.deposit)}
          {booking.sewingFee > 0 && (
            <span className="block text-base text-muted">з них пошиття {formatPrice(booking.sewingFee)}</span>
          )}
        </Fact>
        <Fact label="Мірки клієнта">
          {measurements
            ? `Зріст ${measurements.height}, груди ${measurements.chest}, талія ${measurements.waist}, стегна ${measurements.hips} см`
            : 'Не вказані'}
        </Fact>
      </dl>

      {booking.requests
        .filter((request) => request.status === 'pending')
        .map((request) => (
          <RequestDecision
            key={request.id}
            request={request}
            items={items}
            onReplace={(itemId) => {
              setReplacing(itemId);
              document.getElementById('items')?.scrollIntoView({ behavior: 'smooth' });
            }}
            onDecided={() => void queryClient.invalidateQueries({ queryKey: managerKey })}
          />
        ))}
      {action.isError && (
        <p role="alert" className="mt-5 rounded-2xl bg-accent/10 p-4 text-accent">
          {action.error.message}
        </p>
      )}
      {refusing && isReplaceable && (
        <ReasonForm
          action={status === 'pending' ? 'Відхилити бронь' : 'Скасувати бронь'}
          isPending={action.isPending}
          onSubmit={(reason) => setStatus(status === 'pending' ? 'rejected' : 'cancelled', reason)}
          onClose={() => setRefusing(false)}
        />
      )}
      {status === 'pending' && !refusing && (
        <div className="mt-5 flex flex-wrap gap-3">
          <Button disabled={action.isPending} onClick={() => setStatus('confirmed')}>
            Схвалити бронь
          </Button>
          <Button variant="secondary" disabled={action.isPending} onClick={() => setRefusing(true)}>
            Відхилити
          </Button>
        </div>
      )}
      {canIssue && <IssueForm key={items.map(({ code }) => code).join()} booking={booking} onDone={show} />}
      {status === 'confirmed' && !refusing && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="secondary" disabled={action.isPending} onClick={() => setRefusing(true)}>
            Скасувати бронь
          </Button>
          {today < startDate && <p className="text-muted">Видати можна з {formatDate(startDate)}.</p>}
          {today > endDate && <p className="text-muted">Строк оренди минув, а костюм не забрали.</p>}
        </div>
      )}
      {booking.settlement && <SettlementSummary settlement={booking.settlement} items={items} />}
      {status === 'issued' && <ReturnForm key={daysOverdue} booking={booking} onDone={show} />}

      {status !== 'issued' && (
        <section id="items" className="mt-8">
          <h2 className="text-xl font-sans font-bold">Речі комплекту</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {items.map((item) => {
              const problem = problemOf(item);
              const isWaiting = replacements.some((entry) => entry.status === 'pending' && entry.oldItem.id === item.id);
              return (
                <li key={item.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <span>
                      <span className="font-semibold">{item.name}</span>
                      {problem && <span className="font-semibold text-accent"> · {problemLabels[problem]}</span>}
                      <span className="block text-sm text-muted">
                        {describeItem(item)}
                        <ItemPrice item={item} />
                      </span>
                    </span>
                    {isReplaceable && replacing !== item.id && (
                      <button
                        type="button"
                        className="min-h-11 font-semibold text-accent hover:underline"
                        onClick={() => setReplacing(item.id)}
                      >
                        {isWaiting ? 'Запропонувати іншу' : 'Запропонувати заміну'}
                      </button>
                    )}
                  </div>
                  {isReplaceable && replacing === item.id && (
                    <ReplacementForm bookingId={booking.id} item={item} onDone={show} onCancel={() => setReplacing(null)} />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {replacements.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-sans font-bold">Заміни</h2>
          <ul className="mt-3 space-y-3">
            {replacements.map((entry) => (
              <li key={entry.id} className="panel p-4">
                <p>
                  <span className="font-semibold">{entry.oldItem.name}</span>: {describeItem(entry.oldItem)} →{' '}
                  {describeItem(entry.newItem)}
                </p>
                <p className="text-muted">
                  {entry.reason} · {replacementLabels[entry.status]}
                </p>
                {entry.status === 'pending' && (
                  <button
                    type="button"
                    className="mt-1 min-h-11 font-semibold text-accent hover:underline"
                    disabled={action.isPending}
                    onClick={() =>
                      action.mutate(() => api(`/replacements/${entry.id}`, { method: 'PATCH', body: { status: 'cancelled' } }))
                    }
                  >
                    Відкликати
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {['pending', 'confirmed', 'rejected', 'cancelled'].includes(status) && endDate >= today && (
        <Alternatives bookingId={booking.id} />
      )}
      <BookingPayments booking={booking} onDone={show} />
      {booking.decisions.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-xl font-sans font-bold">Рішення та перевірки</h2>
          <DecisionList items={booking.decisions} />
        </section>
      )}
      <section className="mt-8">
        <h2 className="text-xl font-sans font-bold">Історія</h2>
        <ol className="mt-3 space-y-2">
          {booking.history.map((entry) => (
            <li key={entry.changedAt} className="flex flex-wrap gap-x-3">
              <span className="text-muted">{formatDateTime(entry.changedAt)}</span>
              <span className="font-semibold">{historyLabels[entry.status]}</span>
              <span className="text-muted">
                {entry.changedBy ?? 'автоматично'}
                {entry.reason && `. ${entry.reason}`}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** Клієнт побачить цю причину, а журнал її збереже. */
function ReasonForm({ action, isPending, onSubmit, onClose }: ReasonFormProps) {
  const [reason, setReason] = useState('');
  const check = useFormCheck(clientReasonSchema, { reason });
  return (
    <form
      className="mt-5 max-w-xl space-y-3 panel p-5"
      noValidate
      onBlur={check.onBlur}
      onSubmit={(event) => {
        const body = check.submit(event);
        if (body) onSubmit(body.reason);
      }}
    >
      <Field
        label="Причина для клієнта"
        name="reason"
        error={check.errors.reason}
        hint="Речі одразу стануть вільними, плату за скасування не беремо"
        maxLength={300}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isPending}>
          {action}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Назад
        </Button>
      </div>
    </form>
  );
}
type ReasonFormProps = { action: string; isPending: boolean; onSubmit: (reason: string) => void; onClose: () => void };

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 text-lg">{children}</dd>
    </div>
  );
}
