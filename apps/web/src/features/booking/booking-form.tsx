import { PICKUP_ADDRESS, type Audience, type CostumeDetails } from '@alterwear/shared';
import { useLocation, useNavigate } from 'react-router';
import { SizeChips } from '@/entities/costume/size-chips';
import { SizeTable } from '@/entities/costume/size-table';
import { encodeChoices } from '@/entities/look/looks';
import { useRules } from '@/entities/rules/rules';
import { useSession } from '@/entities/session/session';
import { plural } from '@/shared/lib/format';
import { AudienceChoice } from '@/shared/ui/audience-choice';
import { Button } from '@/shared/ui/button';
import { AvailabilityPanel } from './availability-panel';
import { PartPicker } from './part-picker';
import { PriceSummary } from './price-summary';
import type { CostumeLook } from './use-costume-look';
import { useHold } from './use-hold';

type Props = {
  costume: CostumeDetails;
  /** Порожньо, доки не вибрано, для кого костюм. */
  audience: Audience | undefined;
  onAudience: (audience: Audience) => void;
  look: CostumeLook;
};

export function BookingForm({ costume, audience, onAudience, look }: Props) {
  const { status } = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  const { size, from, to, choices, composed, colorOf } = look;
  const { holdMinutes } = useRules();
  const hold = useHold();

  const change = (changes: Record<string, string>) => {
    hold.reset();
    look.update(changes);
  };
  const { data } = composed;
  // Бронюємо саме ті речі, які показано: вибраний колір не може підмінитися іншим.
  const result = look.request && from && to && data?.problems.length === 0 ? data.look : null;
  const submit = () => {
    if (status !== 'signed-in') {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    } else if (result) {
      hold.mutate({ costumeId: costume.id, from, to, items: result.items.map(({ id }) => id) });
    }
  };
  // Деталь одного кольору, без якої костюм не видають, вибирати нема з чого.
  const parts = data?.parts.filter(({ isRequired, options }) => !isRequired || options.length > 1) ?? [];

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
          {parts.length > 0 && (
            <div className="mt-6">
              {parts.map((part) => (
                <PartPicker
                  key={part.componentId}
                  part={part}
                  value={colorOf(part.componentId)}
                  onChange={(color) => {
                    hold.reset();
                    look.setColor(part.componentId, color);
                  }}
                />
              ))}
            </div>
          )}

          <fieldset className="mt-6">
            <legend className="font-semibold">Дати</legend>
            <AvailabilityPanel
              costumeId={costume.id}
              size={size}
              choices={choices}
              from={from}
              to={to}
              onDates={(start, end) => change({ from: start, to: end })}
              onVariant={(variant) => change({ size: variant.size, parts: encodeChoices(variant.choices) })}
            />
          </fieldset>
        </>
      )}

      <div aria-live="polite" className="mt-6">
        {look.request && composed.isError && <p className="text-accent">{composed.error.message}</p>}
        {result && <PriceSummary price={result.price} />}
        {hold.isError && (
          <p role="alert" className="mt-3 text-accent">
            {hold.error.message}
          </p>
        )}
      </div>

      {result && (
        <>
          <Button className="mt-5 w-full" disabled={hold.isPending || composed.isPlaceholderData} onClick={submit}>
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
