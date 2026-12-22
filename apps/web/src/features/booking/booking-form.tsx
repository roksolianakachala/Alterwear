import {
  addDays,
  bookingRequestSchema,
  HOLD_MINUTES,
  kyivDate,
  rentalDays,
  SIZES,
  type Booking,
  type BookingRequest,
  type CostumeDetails,
  type Quote,
  type Size,
} from '@alterwear/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { AvailabilityCalendar, lastDayOf, monthOf } from '@/entities/booking/availability-calendar';
import { availabilityOptions } from '@/entities/booking/queries';
import { useSession } from '@/entities/session/session';
import { api, ApiError } from '@/shared/api/http';
import { formatDate, formatPeriod, formatPrice } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { PriceSummary } from './price-summary';

/** Вибір живе в адресі, тому не губиться, коли гість іде на сторінку входу. */
export function BookingForm({ costume }: { costume: CostumeDetails }) {
  const [params, setParams] = useSearchParams();
  const { status } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const size = SIZES.find((item) => item === params.get('size'));
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const extras = (params.get('extras') ?? '').split(',').filter(Boolean).map(Number);
  const [month, setMonth] = useState(() => monthOf(from > kyivDate() ? from : kyivDate()));

  const update = (changes: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  const parsed = bookingRequestSchema.safeParse({ costumeId: costume.id, size, from, to, extras });
  const request = parsed.success ? parsed.data : null;
  const requestJson = JSON.stringify(request);
  const attempt = useRef({ requestJson: '', key: '' });

  const availability = useQuery({
    ...availabilityOptions(costume.id, size ?? 'M', month, lastDayOf(month)),
    enabled: size !== undefined,
  });
  const quote = useQuery({
    queryKey: ['quote', requestJson],
    queryFn: ({ signal }) => api<Quote>('/bookings/quote', { method: 'POST', body: request, signal }),
    enabled: request !== null,
    staleTime: 0,
    // Стара ціна видна, поки рахується нова, і форма не стрибає.
    placeholderData: keepPreviousData,
  });
  const hold = useMutation({
    mutationFn: (body: BookingRequest) => {
      // Новий ключ лише для нового вибору. Повторне натискання надсилає той самий.
      const json = JSON.stringify(body);
      if (attempt.current.requestJson !== json) attempt.current = { requestJson: json, key: crypto.randomUUID() };
      return api<Booking>('/bookings', { method: 'POST', body, headers: { 'Idempotency-Key': attempt.current.key } });
    },
    onSuccess: (booking) => navigate(`/bookings/${booking.id}`),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: ['availability'] });
        void queryClient.invalidateQueries({ queryKey: ['quote'] });
      }
    },
  });

  const change = (changes: Record<string, string>) => {
    hold.reset();
    update(changes);
  };
  const moveTo = (start: string) => {
    change({ from: start, to: addDays(start, rentalDays(from, to) - 1) });
    setMonth(monthOf(start));
  };
  const submit = () => {
    if (status !== 'signed-in') {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    } else if (request) {
      hold.mutate(request);
    }
  };

  if (costume.sizes.length === 0) {
    return <p className="mt-8 rounded-2xl bg-line p-4">Зараз немає повного комплекту цього костюма.</p>;
  }

  const optional = costume.components.filter((component) => !component.required);
  const nearestFrom = quote.data?.nearestFrom;
  const dateError = size && from && !parsed.success ? parsed.error.issues[0]?.message : null;

  return (
    <section className="mt-8 rounded-3xl bg-surface p-5 sm:p-7">
      <h2 className="text-xl">Забронювати</h2>

      <fieldset className="mt-5">
        <legend className="mb-2 font-semibold">Розмір</legend>
        <div className="flex flex-wrap gap-2">
          {costume.sizes.map((item: Size) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === size}
              onClick={() => change({ size: item })}
              className="size-11 rounded-full border border-line font-semibold transition hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
            >
              {item}
            </button>
          ))}
        </div>
      </fieldset>

      {!size && <p className="mt-4 text-muted">Виберіть розмір, і ми покажемо вільні дати.</p>}

      {size && (
        <>
          <fieldset className="mt-6">
            <legend className="font-semibold">Дати</legend>
            <p className="mb-2 text-sm text-muted">
              {from ? formatPeriod(from, to) : 'Натисніть день видачі, потім день повернення.'}
            </p>
            {availability.isError ? (
              <p role="alert" className="text-curtain">
                {availability.error.message}
              </p>
            ) : (
              <div className={availability.data ? '' : 'pointer-events-none opacity-50'}>
                <AvailabilityCalendar
                  month={month}
                  onMonthChange={setMonth}
                  busyDates={new Set(availability.data?.busyDates)}
                  from={from}
                  to={to}
                  onSelect={(start, end) => change({ from: start, to: end })}
                />
              </div>
            )}
          </fieldset>

          {optional.length > 0 && (
            <fieldset className="mt-6">
              <legend className="mb-1 font-semibold">Додати до образу</legend>
              {optional.map((component) => {
                const isChosen = extras.includes(component.id);
                return (
                  <label key={component.id} className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-5 accent-curtain"
                      checked={isChosen}
                      onChange={() =>
                        change({
                          extras: (isChosen
                            ? extras.filter((id) => id !== component.id)
                            : [...extras, component.id]
                          ).join(','),
                        })
                      }
                    />
                    <span className="flex-1">{component.name}</span>
                    <span className="text-muted">+{formatPrice(component.dailyPrice)} за добу</span>
                  </label>
                );
              })}
            </fieldset>
          )}
        </>
      )}

      <div aria-live="polite" className="mt-6">
        {dateError && <p className="text-curtain">{dateError}</p>}
        {quote.isError && <p className="text-curtain">{quote.error.message}</p>}
        {request && quote.data?.price && <PriceSummary price={quote.data.price} />}
        {request && quote.data && !quote.data.price && (
          <div className="rounded-2xl bg-gold/25 p-4">
            <p>На ці дати немає повного комплекту.</p>
            {nearestFrom ? (
              <button type="button" className="mt-1 font-semibold underline" onClick={() => moveTo(nearestFrom)}>
                Вибрати найближчі вільні: з {formatDate(nearestFrom)}
              </button>
            ) : (
              <p className="mt-1">Найближчі пів року теж зайняті. Спробуйте інший розмір.</p>
            )}
          </div>
        )}
        {hold.isError && (
          <p role="alert" className="mt-3 text-curtain">
            {hold.error.message}
          </p>
        )}
      </div>

      {request && quote.data?.price && (
        <>
          <Button className="mt-5 w-full" disabled={hold.isPending || quote.isPlaceholderData} onClick={submit}>
            {status === 'signed-in' ? `Зарезервувати на ${HOLD_MINUTES} хвилин` : 'Увійти й забронювати'}
          </Button>
          <p className="mt-3 text-center text-sm text-muted">Оплата під час видачі костюма.</p>
        </>
      )}
    </section>
  );
}
