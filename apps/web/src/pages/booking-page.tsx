import { kyivDate, rentalDays, type Booking } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { cancelQuestion, cancelTermsText } from '@/entities/booking/cancel-terms';
import { ItemPrice } from '@/entities/booking/item-price';
import { describeItem } from '@/entities/booking/item-text';
import { mixLink } from '@/entities/look/looks';
import { usePictureOf } from '@/entities/costume/models';
import { bookingOptions, bookingsOptions } from '@/entities/booking/queries';
import { SettlementSummary } from '@/entities/booking/settlement-summary';
import { StatusBadge } from '@/entities/booking/status-badge';
import { PickupPoint } from '@/entities/pickup/pickup-point';
import { useSession } from '@/entities/session/session';
import { HoldCountdown } from '@/features/booking/hold-countdown';
import { ClientRequests } from '@/features/rental/client-requests';
import { ReplacementDecision } from '@/features/rental/replacement-decision';
import { ReviewForm } from '@/features/reviews/review-form';
import { api, ApiError } from '@/shared/api/http';
import { formatDate, formatPeriod, formatPrice, plural } from '@/shared/lib/format';
import { translate } from '@/shared/i18n/translate';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button, buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

/** Що з оплатою: клієнт бачить те саме, що й каса. */
function rentStatus({ status, rentDue }: Booking) {
  if (rentDue < 0) return `прокат поверне ${formatPrice(-rentDue)}`;
  if (rentDue > 0)
    return status === 'pending' || status === 'confirmed'
      ? `до сплати під час видачі ${formatPrice(rentDue)}`
      : `до сплати ${formatPrice(rentDue)}`;
  if (status === 'hold') return 'оплата під час видачі';
  return ['confirmed', 'issued', 'returned'].includes(status) ? 'сплачено' : null;
}

export function BookingPage() {
  const pictureOf = usePictureOf();
  const { id = '' } = useParams();
  const { userId } = useSession();
  const queryClient = useQueryClient();
  const options = bookingOptions(userId, id);
  const { data: booking, error, refetch } = useQuery(options);
  const [hasAgreed, setHasAgreed] = useState(false);
  const [isAgreementMissed, setIsAgreementMissed] = useState(false);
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

  const period = { from: booking.startDate, to: booking.endDate };
  const isOwn = booking.costume.id === null;
  const again = isOwn
    ? mixLink(booking.audience, booking.items, { ...period, name: booking.costume.title })
    : `/costumes/${booking.costume.id}?${new URLSearchParams({ size: booking.size ?? '', ...period })}`;
  // Сервер відмовив у підтвердженні й пояснив, що саме не так.
  const reasons = action.error instanceof ApiError ? action.error.details.reasons : undefined;
  const isRefused = Array.isArray(reasons);
  const hasQuestion = booking.replacements.some(({ status }) => status === 'pending');
  const rentText = rentStatus(booking);
  const daysLate = booking.status === 'issued' ? rentalDays(booking.endDate, kyivDate()) - 1 : 0;
  const isSewn = !booking.tailoring || booking.tailoring.status === 'ready';
  // Поки костюма немає в каталозі, його сторінка недоступна.
  const isListed = !booking.tailoring || booking.tailoring.isPublished;
  const canCancel = ['hold', 'pending', 'confirmed'].includes(booking.status);
  const cancel = () => {
    if (window.confirm(translate(cancelQuestion(booking)))) action.mutate('cancel');
  };

  return (
    <div className="mx-auto mt-6 max-w-3xl">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-5xl sm:text-6xl">Бронь №{booking.id}</h1>
        <StatusBadge status={booking.status} />
      </div>

      {booking.family && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-line p-4">
          <p>
            {booking.status === 'hold'
              ? 'Це частина сімейного замовлення. Підтвердити його можна для всіх разом.'
              : 'Це частина сімейного замовлення.'}
          </p>
          <Link
            to={`/bookings/family/${booking.family.id}`}
            className={buttonClass(booking.status === 'hold' ? 'primary' : 'secondary')}
          >
            Уся родина
          </Link>
        </div>
      )}
      {booking.holdSecondsLeft !== null && !booking.family && (
        <section className="mt-6 flex flex-wrap items-center justify-between gap-5 panel border border-accent/50 p-6 sm:p-8">
          <div>
            <p className="text-muted">Комплект тримаємо для вас ще</p>
            <HoldCountdown key={booking.id} secondsLeft={booking.holdSecondsLeft} onExpire={reload} />
          </div>
          <Button disabled={action.isPending} onClick={() => (hasAgreed ? action.mutate('confirm') : setIsAgreementMissed(true))}>
            {action.isPending && action.variables === 'confirm' ? 'Перевіряємо речі…' : 'Підтвердити бронь'}
          </Button>
          <label className="flex w-full cursor-pointer items-start gap-3 border-t border-line pt-5">
            <input
              type="checkbox"
              className="mt-1 size-5 shrink-0 accent-accent"
              checked={hasAgreed}
              aria-invalid={isAgreementMissed}
              onChange={(event) => {
                setHasAgreed(event.target.checked);
                setIsAgreementMissed(false);
              }}
            />
            <span>
              Погоджуюся з умовами: застава {formatPrice(booking.deposit)} повертається після огляду, за пошкодження й запізнення
              прокат може утримати її частину. {cancelTermsText(booking.cancelTerms)}
              {isAgreementMissed && (
                <span role="alert" className="mt-1 block text-sm text-accent">
                  Поставте позначку, що погоджуєтеся з умовами
                </span>
              )}
            </span>
          </label>
        </section>
      )}
      {booking.status === 'pending' && (
        <div className="mt-6 rounded-2xl bg-line p-4">
          <p className="font-semibold">Бронь прийнято, речі залишаються за вами</p>
          <p className="text-muted">Тут потрібна додаткова перевірка. Щойно вона завершиться, ви отримаєте сповіщення.</p>
          {booking.statusReason && <p className="mt-2">{booking.statusReason}</p>}
        </div>
      )}
      {booking.status === 'confirmed' && !hasQuestion && (
        <p className="mt-6 rounded-2xl bg-good/15 p-4">
          {isSewn
            ? `Усе перевірено, комплект чекає на вас ${formatDate(booking.startDate)}.`
            : `Костюм ще шиється. Видамо його ${formatDate(booking.startDate)}.`}{' '}
          {cancelTermsText(booking.cancelTerms)}
        </p>
      )}
      {booking.tailoring && (
        <Link to={`/orders/${booking.tailoring.id}`} className="mt-4 inline-flex min-h-11 items-center font-semibold underline">
          Замовлення на пошиття №{booking.tailoring.id}
        </Link>
      )}
      {booking.status === 'issued' && (
        <p className={`mt-6 rounded-2xl p-4 ${daysLate > 0 ? 'bg-accent/15' : 'bg-good/15'}`}>
          {daysLate > 0
            ? `Костюм мали повернути ${formatDate(booking.endDate)}. Запізнення: ${plural(daysLate, 'день', 'дні', 'днів')}. Поверніть його якнайшвидше, щоб утримали менше із застави.`
            : `Костюм у вас. Поверніть його до ${formatDate(booking.endDate)} включно.`}
        </p>
      )}
      {(booking.status === 'cancelled' || booking.status === 'rejected') && (booking.statusReason || booking.cancelFee > 0) && (
        <div className="mt-6 rounded-2xl bg-line p-4">
          {booking.statusReason && <p>{booking.statusReason}</p>}
          {booking.cancelFee > 0 && <p>Плата за скасування: {formatPrice(booking.cancelFee)}</p>}
          {isListed && (
            <Link className="font-semibold underline" to={again}>
              Підібрати інші дати чи комплект
            </Link>
          )}
        </div>
      )}
      {booking.status === 'expired' && (
        <p className="mt-6 rounded-2xl bg-accent/15 p-4">
          Час резерву минув, і речі знову вільні.{' '}
          <Link className="font-semibold underline" to={again}>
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
      {booking.status === 'returned' && !isOwn && <ReviewForm booking={booking} onSaved={showUpdated} />}
      {action.isError && (
        <div role="alert" className="mt-4 rounded-2xl bg-accent/15 p-4">
          <p className="font-semibold">{action.error.message}</p>
          {isRefused && (
            <>
              <ul className="mt-1">
                {reasons.map((reason) => (
                  <li key={String(reason)}>{String(reason)}</li>
                ))}
              </ul>
              <Link className="mt-2 inline-flex min-h-11 items-center font-semibold underline" to={again}>
                Показати вільні дати й інші комплекти
              </Link>
            </>
          )}
        </div>
      )}

      <div className={`mt-8 grid gap-8 ${booking.costume.imageUrl ? 'sm:grid-cols-[12rem_1fr]' : ''}`}>
        {booking.costume.imageUrl && (
          <img
            src={pictureOf(booking.costume.imageUrl)}
            alt=""
            className="stage aspect-5/6 object-cover w-40 rounded-3xl sm:w-full"
          />
        )}
        <div>
          <h2 className="text-3xl">
            {isListed ? (
              <Link to={isOwn ? again : `/costumes/${booking.costume.id}`} className="hover:underline">
                {booking.costume.title}
              </Link>
            ) : (
              booking.costume.title
            )}
          </h2>
          <p className="mt-2 text-lg">
            {formatPeriod(booking.startDate, booking.endDate)}
            {booking.size && `, розмір ${booking.size}`}
          </p>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {booking.items.map((item) => (
              <li key={item.code} className="flex justify-between gap-4 py-3">
                <span className="font-semibold">{item.name}</span>
                <span className="text-right text-muted">
                  {describeItem(item)}
                  <ItemPrice item={item} />
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 flex flex-wrap gap-x-12 gap-y-3">
            <div>
              <dt className="text-sm text-muted">{booking.sewingFee > 0 ? 'Оренда й пошиття' : 'Оренда'}</dt>
              <dd className="text-2xl font-bold">{formatPrice(booking.totalPrice)}</dd>
              {booking.sewingFee > 0 && <dd className="text-sm text-muted">з них пошиття {formatPrice(booking.sewingFee)}</dd>}
              {rentText && <dd className="text-sm text-muted">{rentText}</dd>}
            </div>
            <div>
              <dt className="text-sm text-muted">Застава</dt>
              <dd className="text-2xl font-bold">{formatPrice(booking.deposit)}</dd>
            </div>
          </dl>
          {isSewn && <ClientRequests booking={booking} onUpdated={showUpdated} />}
          {canCancel && (
            <Button variant="secondary" className="mt-7" disabled={action.isPending} onClick={cancel}>
              Скасувати бронь
            </Button>
          )}
        </div>
      </div>
      {['hold', 'pending', 'confirmed', 'issued'].includes(booking.status) && <PickupPoint className="mt-10" />}
    </div>
  );
}
