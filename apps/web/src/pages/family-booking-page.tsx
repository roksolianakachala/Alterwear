import { type FamilyBooking } from '@alterwear/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { cancelTermsText } from '@/entities/booking/cancel-terms';
import { bookingsOptions } from '@/entities/booking/queries';
import { StatusBadge } from '@/entities/booking/status-badge';
import { usePictureOf } from '@/entities/costume/models';
import { FAMILY_CATALOG, familyBookingOptions } from '@/entities/family/families';
import { PickupPoint } from '@/entities/pickup/pickup-point';
import { useSession } from '@/entities/session/session';
import { HoldCountdown } from '@/features/booking/hold-countdown';
import { api, ApiError } from '@/shared/api/http';
import { translate } from '@/shared/i18n/translate';
import { formatDate, formatPeriod, formatPrice } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button, buttonClass } from '@/shared/ui/button';
import { Message } from '@/shared/ui/message';

const sumOf = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

/** Сімейне замовлення: підтвердити чи скасувати всі костюми разом, а подробиці кожного на сторінці його броні. */
export function FamilyBookingPage() {
  const pictureOf = usePictureOf();
  const { id = '' } = useParams();
  const { userId } = useSession();
  const queryClient = useQueryClient();
  const options = familyBookingOptions(userId, id);
  const { data: family, error, refetch } = useQuery(options);
  const [hasAgreed, setHasAgreed] = useState(false);
  const [isAgreementMissed, setIsAgreementMissed] = useState(false);
  usePageTitle(family?.title ?? 'Сімейне замовлення');

  const reload = useCallback(() => void refetch(), [refetch]);
  const action = useMutation({
    mutationFn: (kind: 'confirm' | 'cancel') => api<FamilyBooking>(`/family-bookings/${id}/${kind}`, { method: 'POST' }),
    onSuccess: (updated) => {
      queryClient.setQueryData(options.queryKey, updated);
      void queryClient.invalidateQueries({ queryKey: bookingsOptions(userId).queryKey });
    },
    onError: reload,
  });

  if (error) {
    const isMissing = error instanceof ApiError && (error.status === 404 || error.status === 400);
    return isMissing ? (
      <Message
        title="Такого сімейного замовлення немає"
        action={
          <Link to="/bookings" className={buttonClass()}>
            Мої бронювання
          </Link>
        }
      />
    ) : (
      <Message title="Замовлення не завантажилось" action={<Button onClick={reload}>Спробувати ще раз</Button>}>
        {error.message}
      </Message>
    );
  }
  const first = family?.bookings[0];
  if (!family || !first)
    return (
      <p role="status" className="py-20 text-center text-muted">
        Завантажуємо замовлення…
      </p>
    );

  const { bookings } = family;
  const held = bookings.find(({ holdSecondsLeft }) => holdSecondsLeft !== null);
  const active = bookings.filter(({ status }) => !['cancelled', 'rejected', 'expired'].includes(status));
  const counted = active.length > 0 ? active : bookings;
  const cancellable = bookings.filter(({ status }) => ['hold', 'pending', 'confirmed'].includes(status));
  const isExpired = bookings.every(({ status }) => status === 'expired');
  const isReady = active.length > 0 && active.every(({ status }) => status === 'confirmed');
  const fee = sumOf(cancellable.map(({ cancelFee }) => cancelFee));
  const deposit = sumOf(counted.map((booking) => booking.deposit));
  const reasons = action.error instanceof ApiError ? action.error.details.reasons : undefined;
  const cancel = () => {
    const question =
      fee > 0
        ? `Скасувати костюми для всієї родини? Безкоштовний строк минув, скасування коштує ${formatPrice(fee)}.`
        : 'Скасувати костюми для всієї родини безкоштовно? Дати одразу стануть вільними для інших.';
    if (window.confirm(translate(question))) action.mutate('cancel');
  };

  return (
    <div className="mx-auto mt-6 max-w-3xl">
      <h1 className="text-5xl sm:text-6xl">{family.title}</h1>
      <p className="mt-2 text-lg text-muted">
        Сімейне замовлення №{family.id}, {formatPeriod(first.startDate, first.endDate)}
      </p>

      {held && (
        <section className="mt-6 flex flex-wrap items-center justify-between gap-5 panel border border-accent/50 p-6 sm:p-8">
          <div>
            <p className="text-muted">Костюми для всіх тримаємо ще</p>
            <HoldCountdown key={held.id} secondsLeft={held.holdSecondsLeft!} onExpire={reload} />
          </div>
          <Button disabled={action.isPending} onClick={() => (hasAgreed ? action.mutate('confirm') : setIsAgreementMissed(true))}>
            {action.isPending && action.variables === 'confirm' ? 'Перевіряємо речі…' : 'Підтвердити для всіх'}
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
              Погоджуюся з умовами: застава {formatPrice(deposit)} повертається після огляду, за пошкодження й запізнення прокат
              може утримати її частину. {cancelTermsText(first.cancelTerms)}
              {isAgreementMissed && (
                <span role="alert" className="mt-1 block text-sm text-accent">
                  Поставте позначку, що погоджуєтеся з умовами
                </span>
              )}
            </span>
          </label>
        </section>
      )}
      {isReady && (
        <p className="mt-6 rounded-2xl bg-good/15 p-4">
          {`Усе перевірено, костюми чекають на вас ${formatDate(first.startDate)}.`} {cancelTermsText(first.cancelTerms)}
        </p>
      )}
      {isExpired && (
        <p className="mt-6 rounded-2xl bg-accent/15 p-4">
          Час резерву минув, і речі знову вільні.{' '}
          <Link className="font-semibold underline" to={FAMILY_CATALOG}>
            Забронювати ще раз
          </Link>
        </p>
      )}
      {action.isError && (
        <div role="alert" className="mt-4 rounded-2xl bg-accent/15 p-4">
          <p className="font-semibold">{action.error.message}</p>
          {Array.isArray(reasons) && (
            <ul className="mt-1">
              {reasons.map((reason) => (
                <li key={String(reason)}>{String(reason)}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ul className="mt-8 divide-y divide-line border-y border-line">
        {bookings.map((booking) => (
          <li key={booking.id} className="relative flex items-center gap-4 py-4 sm:gap-6">
            {booking.costume.imageUrl && (
              <img
                src={pictureOf(booking.costume.imageUrl)}
                alt=""
                className="stage aspect-5/6 w-16 rounded-xl object-cover sm:w-20"
              />
            )}
            <div className="min-w-0 flex-1">
              <Link to={`/bookings/${booking.id}`} className="text-lg font-bold after:absolute after:inset-0">
                {booking.costume.title}
              </Link>
              <p className="mt-0.5 mb-2 text-muted">
                Бронь №{booking.id}
                {booking.size && `, розмір ${booking.size}`}
              </p>
              <StatusBadge status={booking.status} />
              {booking.replacements.some(({ status }) => status === 'pending') && (
                <p className="mt-2 font-semibold text-accent">Менеджер пропонує заміну</p>
              )}
            </div>
            <p className="self-start pt-0.5 font-semibold">{formatPrice(booking.totalPrice)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-5 flex flex-wrap gap-x-12 gap-y-3">
        <div>
          <dt className="text-sm text-muted">Оренда для всіх</dt>
          <dd className="text-2xl font-bold">{formatPrice(sumOf(counted.map(({ totalPrice }) => totalPrice)))}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Застава</dt>
          <dd className="text-2xl font-bold">{formatPrice(deposit)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-muted">Щоб змінити чи скасувати щось для однієї людини, відкрийте її костюм зі списку.</p>
      {cancellable.length > 0 && (
        <Button variant="secondary" className="mt-6" disabled={action.isPending} onClick={cancel}>
          Скасувати для всієї родини
        </Button>
      )}
      {active.length > 0 && <PickupPoint className="mt-10" />}
    </div>
  );
}
