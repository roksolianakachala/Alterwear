import { PICKUP_ADDRESS, rentalPeriodIssues, kyivDate, type MixPart } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { mixCalendarOptions, mixCheckOptions } from '@/entities/look/looks';
import { useRules } from '@/entities/rules/rules';
import { useSession } from '@/entities/session/session';
import { PeriodPanel, PeriodResult } from '@/features/booking/availability-panel';
import { PriceSummary } from '@/features/booking/price-summary';
import { useHold } from '@/features/booking/use-hold';
import { SaveLook } from '@/features/look-builder/save-look';
import { MixItems } from '@/features/mix/mix-items';
import { costumesOf, useMix, type Mix } from '@/features/mix/use-mix';
import { WardrobePicker } from '@/features/mix/wardrobe-picker';
import { formatPrice, plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { AudienceChoice } from '@/shared/ui/audience-choice';
import { Button } from '@/shared/ui/button';
import { inputClass } from '@/shared/ui/field';
import { Message } from '@/shared/ui/message';

const MixModel = lazy(() => import('@/widgets/showroom/mix-model'));
const modelClass = 'aspect-5/6 max-h-[70svh] w-full';

export function ConstructorPage() {
  usePageTitle('Конструктор образів');
  const { search } = useLocation();
  const mix = useMix();
  const { audience, wardrobe, chosen, missing } = mix;

  // Раніше конструктор змінював один костюм. Тепер це робить сторінка костюма, і старі посилання ведуть туди.
  const params = new URLSearchParams(search);
  const oldCostume = params.get('costume');
  if (oldCostume) {
    params.delete('costume');
    return <Navigate replace to={`/costumes/${encodeURIComponent(oldCostume)}?${params}`} />;
  }

  return (
    <div className="mt-6">
      <h1 className="text-5xl sm:text-6xl">Конструктор образів</h1>
      <p className="mt-3 mb-8 max-w-2xl text-lg text-muted">
        Складіть образ, якого немає в каталозі: камзол пірата, корона королеви й плащ доміно. Кожна річ має свою ціну, а ми
        перевіримо, щоб усі були вільні разом.
      </p>
      <AudienceChoice legend="Для кого образ" value={audience} onChange={mix.setAudience} />
      {!audience ? (
        <p className="mt-4 text-muted">Дитячі й дорослі речі мають різні розміри, тому починаємо з цього.</p>
      ) : wardrobe.isError ? (
        <Message title="Гардероб не завантажився" action={<Button onClick={() => wardrobe.refetch()}>Спробувати ще раз</Button>}>
          {wardrobe.error.message}
        </Message>
      ) : !wardrobe.data ? (
        <div role="status" aria-label="Завантажуємо гардероб" className="mt-8 h-[36rem] animate-pulse rounded-3xl bg-line" />
      ) : (
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-2 lg:gap-14">
          <div className="min-w-0 lg:sticky lg:top-[calc(var(--header)+1rem)]">
            <Suspense fallback={<div className={`rounded-3xl bg-ground ${modelClass}`} />}>
              <MixModel
                audience={audience}
                parts={chosen.map(({ part, item }) => ({ slug: item.slug, name: item.name, color: part.color }))}
                className={modelClass}
              />
            </Suspense>
          </div>
          <div className="min-w-0">
            {missing > 0 && (
              <p role="status" className="mb-6 rounded-2xl bg-accent/15 p-4">
                {plural(missing, 'річ', 'речі', 'речей')} з цього образу зараз немає в прокаті. Виберіть щось замість.
              </p>
            )}
            <Start mix={mix} />
            <WardrobePicker wardrobe={wardrobe.data} chosen={chosen} onTake={mix.take} onDrop={mix.drop} />
            {chosen.length > 0 && (
              <>
                {/* Поки гість гортає гардероб, ціна образу й шлях до броні завжди під рукою. */}
                <a
                  href="#look"
                  className="sticky bottom-3 z-10 mt-5 flex min-h-12 items-center justify-between gap-4 rounded-2xl border border-gold bg-surface px-5 py-2 font-semibold shadow-2xl"
                >
                  <span>
                    {plural(chosen.length, 'річ', 'речі', 'речей')},{' '}
                    {formatPrice(chosen.reduce((sum, { dailyPrice }) => sum + dailyPrice, 0))} за добу
                  </span>
                  <span className="shrink-0 text-accent">До образу й дат</span>
                </a>
                <Order mix={mix} />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Порожній манекен або речі готового костюма, які потім можна міняти. */
function Start({ mix: { wardrobe, chosen, setParts, startFrom } }: { mix: Mix }) {
  return (
    <div className="mb-8 flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-1 basis-64">
        <span className="mb-1.5 block text-sm font-semibold">Почати з готового костюма</span>
        <select className={inputClass} value="" onChange={(event) => startFrom(Number(event.target.value))}>
          <option value="">Виберіть костюм</option>
          {costumesOf(wardrobe.data ?? []).map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </label>
      {chosen.length > 0 && (
        <Button variant="secondary" onClick={() => setParts([], { name: '' })}>
          Зняти все
        </Button>
      )}
    </div>
  );
}

/** Вибрані речі, спільний календар, ціна кожної речі й бронь. */
function Order({ mix }: { mix: Mix }) {
  const { chosen, parts, from, to, isReady } = mix;
  const { status } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const rules = useRules();
  const hold = useHold();
  const [isBooking, setIsBooking] = useState(false);
  const hasPeriod = Boolean(from && to) && rentalPeriodIssues(from, to, kyivDate(), rules).length === 0;
  const query = useQuery({ ...mixCheckOptions({ parts, ...(hasPeriod && { from, to }) }), enabled: isReady });
  // Поки рахується нове, старі ціни показуємо лише для того самого набору речей.
  const isSame =
    query.data?.parts.map(({ componentId }) => componentId).join() === parts.map(({ componentId }) => componentId).join();
  const check = isSame ? query.data : undefined;
  const title =
    mix.name ||
    chosen
      .slice(0, 3)
      .map(({ item }) => item.name)
      .join(', ')
      .slice(0, 60);

  const change = (action: () => void) => {
    hold.reset();
    setIsBooking(false);
    action();
  };
  const setParts = (next: MixPart[]) => change(() => mix.setParts(next));
  const book = () => {
    if (status !== 'signed-in') {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    } else if (check?.items) {
      setIsBooking(true);
      hold.mutate({ lookName: title, from, to, items: check.items.map(({ id }) => id) });
    }
  };

  return (
    <section id="look" className="mt-10 panel p-5 sm:p-7">
      <h2 className="text-3xl">Ваш образ</h2>
      <div className="mt-4">
        <MixItems
          chosen={chosen}
          check={hasPeriod ? check : undefined}
          onChange={(part) => change(() => mix.change(part))}
          onDrop={(componentId) => change(() => mix.drop(componentId))}
        />
      </div>
      {check && check.clashes.length > 0 && (
        <div role="alert" className="mt-5 rounded-2xl bg-accent/15 p-4">
          <p className="font-semibold">Ці речі разом не вдягнути</p>
          <ul className="mt-1">
            {check.clashes.map((clash) => (
              <li key={clash}>{clash}</li>
            ))}
          </ul>
        </div>
      )}
      {check && check.tips.length > 0 && (
        <div className="mt-5 rounded-2xl bg-line p-4">
          <p className="font-semibold">Порада стиліста, бронювати вона не заважає</p>
          <ul className="mt-1">
            {check.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      )}

      <fieldset className="mt-7 min-w-0">
        <legend className="mb-1 font-semibold">Дати, коли всі речі вільні разом</legend>
        <PeriodPanel
          from={from}
          to={to}
          onDates={(start, end) => change(() => mix.update({ from: start, to: end }))}
          calendarOf={(range) => mixCalendarOptions({ parts, ...range })}
          checkOf={(period) => mixCheckOptions({ parts, ...period })}
        >
          {(result, onMove) => (
            <PeriodResult
              result={result}
              period={{ from, to }}
              onMove={onMove}
              onVariant={(variant) => setParts(variant.parts)}
            />
          )}
        </PeriodPanel>
      </fieldset>

      <div aria-live="polite" className="mt-7">
        {query.isError && <p className="text-accent">{query.error.message}</p>}
        {check && (!hasPeriod || check.items) && check.clashes.length === 0 && (
          <>
            <PriceSummary price={check.price} items={check.parts} />
            {hasPeriod ? (
              <>
                <Button className="mt-5 w-full" disabled={hold.isPending || query.isPlaceholderData} onClick={book}>
                  {hold.isPending
                    ? 'Резервуємо…'
                    : status === 'signed-in'
                      ? `Зарезервувати на ${plural(rules.holdMinutes, 'хвилину', 'хвилини', 'хвилин')}`
                      : 'Увійти й забронювати'}
                </Button>
                <p className="mt-3 text-center text-sm text-muted">Оплата й видача в прокаті: {PICKUP_ADDRESS}.</p>
              </>
            ) : (
              <p className="mt-4 text-muted">Це ціна за одну добу. Виберіть дати, щоб забронювати.</p>
            )}
          </>
        )}
        {isBooking && hold.isError && (
          <p role="alert" className="mt-3 text-accent">
            {hold.error.message}
          </p>
        )}
      </div>
      {check && check.clashes.length === 0 && <SaveLook key={JSON.stringify(parts)} title={title} look={{ parts }} />}
      <p className="mt-6 text-muted">
        Щоб змінити лише колір готового костюма, відкрийте{' '}
        <Link to="/catalog" className="font-semibold text-ink underline">
          його сторінку в каталозі
        </Link>
        .
      </p>
    </section>
  );
}
