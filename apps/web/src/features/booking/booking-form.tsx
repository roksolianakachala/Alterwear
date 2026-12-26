import { bookingRequestSchema, PICKUP_ADDRESS, SIZES, type CostumeDetails, type Quote, type Size } from '@alterwear/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useRules } from '@/entities/rules/rules';
import { useSession } from '@/entities/session/session';
import { api, ApiError } from '@/shared/api/http';
import { formatPrice, plural } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { AvailabilityPanel } from './availability-panel';
import { PriceSummary } from './price-summary';
import { useHold } from './use-hold';

/** Вибір живе в адресі, тому не губиться, коли гість іде на сторінку входу. */
export function BookingForm({ costume }: { costume: CostumeDetails }) {
  const [params, setParams] = useSearchParams();
  const { status } = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  const size = SIZES.find((item) => item === params.get('size'));
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const extras = (params.get('extras') ?? '').split(',').filter(Boolean).map(Number);
  const { holdMinutes } = useRules();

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

  const quote = useQuery({
    queryKey: ['quote', requestJson],
    queryFn: ({ signal }) => api<Quote>('/bookings/quote', { method: 'POST', body: request, signal }),
    enabled: request !== null,
    staleTime: 0,
    // Стара ціна видна, поки рахується нова, і форма не стрибає.
    placeholderData: keepPreviousData,
  });
  const hold = useHold();

  const change = (changes: Record<string, string>) => {
    hold.reset();
    update(changes);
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

  return (
    <section className="mt-8 rounded-3xl bg-surface p-5 sm:p-7">
      <h2 className="text-3xl">Забронювати</h2>

      <fieldset className="mt-5">
        <legend className="mb-2 font-semibold">Розмір</legend>
        <div className="flex flex-wrap gap-2">
          {costume.sizes.map((item: Size) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === size}
              onClick={() => change({ size: item })}
              className="size-11 rounded-full border border-line font-semibold transition hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ground"
            >
              {item}
            </button>
          ))}
        </div>
      </fieldset>

      {!size && <p className="mt-4 text-muted">Виберіть розмір, і ми покажемо вільні дати.</p>}

      {size && (
        <>
          {optional.length > 0 && (
            <fieldset className="mt-6">
              <legend className="mb-1 font-semibold">Додати до образу</legend>
              {optional.map((component) => {
                const isChosen = extras.includes(component.id);
                return (
                  <label key={component.id} className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-5 accent-accent"
                      checked={isChosen}
                      onChange={() =>
                        change({
                          extras: (isChosen ? extras.filter((id) => id !== component.id) : [...extras, component.id]).join(','),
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

          <fieldset className="mt-6">
            <legend className="font-semibold">Дати</legend>
            <AvailabilityPanel
              costumeId={costume.id}
              size={size}
              choices={extras.map((componentId) => ({ componentId }))}
              from={from}
              to={to}
              onDates={(start, end) => change({ from: start, to: end })}
              onVariant={(variant) =>
                change({
                  size: variant.size,
                  extras: optional
                    .filter(({ id }) => variant.choices.some(({ componentId }) => componentId === id))
                    .map(({ id }) => id)
                    .join(','),
                })
              }
            />
          </fieldset>
        </>
      )}

      <div aria-live="polite" className="mt-6">
        {/* Помилку в датах уже пояснив календар. */}
        {request && quote.isError && !(quote.error instanceof ApiError && quote.error.status === 400) && (
          <p className="text-accent">{quote.error.message}</p>
        )}
        {request && quote.data?.price && <PriceSummary price={quote.data.price} />}
        {hold.isError && (
          <p role="alert" className="mt-3 text-accent">
            {hold.error.message}
          </p>
        )}
      </div>

      {request && quote.data?.price && (
        <>
          <Button className="mt-5 w-full" disabled={hold.isPending || quote.isPlaceholderData} onClick={submit}>
            {hold.isPending
              ? 'Резервуємо…'
              : status === 'signed-in'
                ? `Зарезервувати на ${plural(holdMinutes, 'хвилину', 'хвилини', 'хвилин')}`
                : 'Увійти й забронювати'}
          </Button>
          <p className="mt-3 text-center text-sm text-muted">Оплата й видача в прокаті: {PICKUP_ADDRESS}.</p>
        </>
      )}
    </section>
  );
}
