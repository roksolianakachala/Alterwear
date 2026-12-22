import { kyivDate, type Booking } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { describeItem } from '@/entities/booking/item-text';
import { pictureOf } from '@/entities/costume/models';
import { bookingOptions, bookingsOptions } from '@/entities/booking/queries';
import { SettlementSummary } from '@/entities/booking/settlement-summary';
import { StatusBadge } from '@/entities/booking/status-badge';
import { useSession } from '@/entities/session/session';
import { HoldCountdown } from '@/features/booking/hold-countdown';
import { ClientRequests } from '@/features/rental/client-requests';
import { ReplacementDecision } from '@/features/rental/replacement-decision';
import { ReviewForm } from '@/features/reviews/review-form';
import { api, ApiError } from '@/shared/api/http';
import { formatPeriod, formatPrice } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button, buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

export function BookingPage() {
  const { id = '' } = useParams();
  const { userId } = useSession();
  const queryClient = useQueryClient();
  const options = bookingOptions(userId, id);
  const { data: booking, error, refetch } = useQuery(options);
  const [hasAgreed, setHasAgreed] = useState(false);
  usePageTitle(`Бронь №${id}`);

  const showUpdated = (updated: Booking) => {
    queryClient.setQueryData(options.queryKey, updated);
    void queryClient.invalidateQueries({ queryKey: bookingsOptions(userId).queryKey, exact: true });
  };
  const action = useMutation({
    mutationFn: (kind: 'confirm' | 'cancel') =>
      kind === 'confirm'
        ? api<Booking>(`/bookings/${id}/confirm`, { method: 'POST' })
        : api<Booking>(`/bookings/${id}/status`, { method: 'PATCH', body: { status: 'cancelled' } }),
    onSuccess: (updated) => showUpdated(updated),
    onError: () => void refetch(),
  });
  const reload = useCallback(() => void refetch(), [refetch]);

  if (error) {
    const isMissing = error instanceof ApiError && (error.status === 404 || error.status === 400);
    return isMissing ? (
      <Message
        title="Такої броні немає"
        action={
          <Link to="/bookings" className={buttonClass()}>
            Мої бронювання
          </Link>
        }
      />
    ) : (
      <Message title="Бронь не завантажилась" action={<Button onClick={reload}>Спробувати ще раз</Button>}>
        {error.message}
      </Message>
    );
  }
  if (!booking)
    return (
      <p role="status" className="py-20 text-center text-muted">
        Завантажуємо бронь…
      </p>
    );

  // У день видачі костюм уже зібрано, тому схвалену бронь скасовує лише менеджер.
  const isTooLate = booking.status === 'confirmed' && booking.startDate <= kyivDate();
  const canCancel = ['hold', 'pending', 'confirmed'].includes(booking.status) && !isTooLate;
  const cancel = () => {
    if (window.confirm('Скасувати бронь? Дати одразу стануть вільними для інших.')) action.mutate('cancel');
  };

  return (
    <div className="mx-auto mt-6 max-w-3xl">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-5xl sm:text-6xl">Бронь №{booking.id}</h1>
        <StatusBadge status={booking.status} />
      </div>

      {booking.holdSecondsLeft !== null && (
        <section className="mt-6 flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-accent/50 bg-surface p-6 sm:p-8">
          <div>
            <p className="text-muted">Комплект тримаємо для вас ще</p>
            <HoldCountdown key={booking.id} secondsLeft={booking.holdSecondsLeft} onExpire={reload} />
          </div>
          <Button disabled={action.isPending || !hasAgreed} onClick={() => action.mutate('confirm')}>
            Підтвердити бронь
          </Button>
          <label className="flex w-full cursor-pointer items-start gap-3 border-t border-line pt-5">
            <input
              type="checkbox"
              className="mt-1 size-5 shrink-0 accent-accent"
              checked={hasAgreed}
              onChange={(event) => setHasAgreed(event.target.checked)}
            />
            <span>
              Погоджуюся з умовами: застава {formatPrice(booking.deposit)} повертається після огляду, за пошкодження й запізнення
              прокат може утримати її частину. Скасувати безкоштовно можна до дня видачі.
            </span>
          </label>
        </section>
      )}
      {booking.status === 'pending' && (
        <p className="mt-6 rounded-2xl bg-line p-4">Бронь підтверджено вами. Тепер її має схвалити менеджер прокату.</p>
      )}
      {booking.status === 'expired' && (
        <p className="mt-6 rounded-2xl bg-accent/15 p-4">
          Час резерву минув, і речі знову вільні.{' '}
          <Link
            className="font-semibold underline"
            to={`/costumes/${booking.costume.id}?size=${booking.size ?? ''}&from=${booking.startDate}&to=${booking.endDate}`}
          >
            Забронювати ще раз
          </Link>
        </p>
      )}
      {booking.replacements
        .filter((replacement) => replacement.status === 'pending')
        .map((replacement) => (
          <ReplacementDecision key={replacement.id} replacement={replacement} onDecided={showUpdated} onError={reload} />
        ))}
      {booking.settlement && <SettlementSummary settlement={booking.settlement} items={booking.items} />}
      {booking.status === 'returned' && <ReviewForm booking={booking} onSaved={showUpdated} />}
      {action.isError && (
        <p role="alert" className="mt-4 text-accent">
          {action.error.message}
        </p>
      )}

      <div className="mt-8 grid gap-8 sm:grid-cols-[12rem_1fr]">
        {booking.costume.imageUrl && (
          <img
            src={pictureOf(booking.costume.imageUrl)}
            alt=""
            className="stage aspect-5/6 object-cover w-40 rounded-3xl sm:w-full"
          />
        )}
        <div>
          <h2 className="text-3xl">
            <Link to={`/costumes/${booking.costume.id}`} className="hover:underline">
              {booking.costume.title}
            </Link>
          </h2>
          <p className="mt-2 text-lg">
            {formatPeriod(booking.startDate, booking.endDate)}
            {booking.size && `, розмір ${booking.size}`}
          </p>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {booking.items.map((item) => (
              <li key={item.code} className="flex justify-between gap-4 py-3">
                <span className="font-semibold">{item.name}</span>
                <span className="text-right text-muted">{describeItem(item)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 flex flex-wrap gap-x-12 gap-y-3">
            <div>
              <dt className="text-sm text-muted">До сплати</dt>
              <dd className="text-2xl font-bold">{formatPrice(booking.totalPrice)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Застава</dt>
              <dd className="text-2xl font-bold">{formatPrice(booking.deposit)}</dd>
            </div>
          </dl>
          <ClientRequests booking={booking} onUpdated={showUpdated} />
          {isTooLate && <p className="mt-6 text-muted">Сьогодні день видачі. Щоб скасувати бронь, зв’яжіться з прокатом.</p>}
          {canCancel && (
            <Button variant="secondary" className="mt-7" disabled={action.isPending} onClick={cancel}>
              Скасувати бронь
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
