import {
  audienceOf,
  bookingRequestSchema,
  PICKUP_ADDRESS,
  SIZES,
  type Audience,
  type CostumeDetails,
  type Quote,
} from '@alterwear/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { SizeChips } from '@/entities/costume/size-chips';
import { SizeTable } from '@/entities/costume/size-table';
import { useRules } from '@/entities/rules/rules';
import { useSession } from '@/entities/session/session';
import { api, ApiError } from '@/shared/api/http';
import { formatPrice, plural } from '@/shared/lib/format';
import { AudienceChoice } from '@/shared/ui/audience-choice';
import { Button } from '@/shared/ui/button';
import { AvailabilityPanel } from './availability-panel';
import { PriceSummary } from './price-summary';
import { useHold } from './use-hold';

/** Вибір живе в адресі, тому не губиться, коли гість іде на сторінку входу. */
type Props = {
  costume: CostumeDetails;
  /** Порожньо, доки не вибрано, для кого костюм. */
  audience: Audience | undefined;
  onAudience: (audience: Audience) => void;
};

export function BookingForm({ costume, audience, onAudience }: Props) {
  const [params, setParams] = useSearchParams();
  const { status } = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  // Розмір з іншої сітки не підходить: спершу вік, тоді розмір.
  const size = audience && SIZES.find((item) => item === params.get('size') && audienceOf(item) === audience);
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

  const optional = costume.components.filter((component) => !component.required);

  return (
    <section className="mt-8 panel p-5 sm:p-7">
      <h2 className="text-3xl">Забронювати</h2>

      {costume.pairId !== null ? (
        <AudienceChoice value={audience} onChange={onAudience} className="mt-5" />
      ) : (
        <p className="mt-5 text-muted">
          {costume.audience === 'child' ? 'Цей костюм лише для дитини.' : 'Цей костюм лише для дорослого.'}
        </p>
      )}

      {!audience ? (
        <p className="mt-4 text-muted">Від цього залежать розміри, ціна й вільні дати.</p>
      ) : costume.sizes.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-line p-4">Зараз немає повного комплекту цього костюма.</p>
      ) : (
        <fieldset className="mt-6 min-w-0">
          <legend className="mb-2 font-semibold">Розмір</legend>
          <SizeChips sizes={costume.sizes} value={size} onPick={(item) => change({ size: item })} />
          <details className="mt-3" open={!size}>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">Таблиця розмірів</summary>
            <SizeTable audience={audience} marked={size} sizes={costume.sizes} onPick={(item) => change({ size: item })} />
          </details>
          {!size && <p className="mt-4 text-muted">Виберіть розмір, і ми покажемо вільні дати.</p>}
        </fieldset>
      )}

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
