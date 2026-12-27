import { useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { CostumeGrid, CostumeGridSkeleton } from '@/entities/costume/costume-grid';
import { catalogOptions } from '@/entities/costume/queries';
import { familiesOptions } from '@/entities/family/families';
import { FamilyCard } from '@/entities/family/family-card';
import { useSavedMeasurements } from '@/entities/session/measurements';
import { useSession } from '@/entities/session/session';
import { CatalogFilters } from '@/features/catalog-filters/catalog-filters';
import { useCatalogFilters } from '@/features/catalog-filters/use-catalog-filters';
import { Matches } from '@/features/matching/matches';
import { budgetOf, matchingOf, type Missing } from '@/features/matching/request';
import { translate } from '@/shared/i18n/translate';
import { plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { inputClass } from '@/shared/ui/field';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';

const MISSING: Record<Missing, string> = { audience: 'для кого костюм', dates: 'дати', fit: 'розмір або мірки' };

/** Панель їде разом зі сторінкою. Якщо вона вища за екран, прилипає нижнім краєм, тож власної прокрутки не має. */
function keepInView(panel: HTMLElement) {
  const observer = new ResizeObserver(() =>
    panel.style.setProperty('--top', `min(var(--header) + 0.75rem, 100svh - ${panel.offsetHeight}px - 1rem)`),
  );
  observer.observe(panel);
  return () => observer.disconnect();
}

export function CatalogPage() {
  usePageTitle('Каталог');
  const filters = useCatalogFilters();
  const { params, isFamily, isMatching, update, reset, error } = filters;
  const { status } = useSession();
  const { saved, isLoading } = useSavedMeasurements();
  const { audience } = filters;
  const matching = matchingOf({
    params,
    audience,
    measurements: filters.measurements ?? (audience ? saved[audience] : null),
  });
  const results = useRef<HTMLDivElement>(null);
  const isWaiting = status === 'loading' || isLoading;
  const catalog = useQuery({ ...catalogOptions(params.toString()), enabled: error === null && !isFamily && !isMatching });
  const data = catalog.data;

  return (
    <>
      <h1 className="mt-6 text-5xl sm:text-6xl">Каталог костюмів</h1>
      <div className="mt-6 grid items-start gap-6 lg:mt-8 lg:gap-10 lg:grid-cols-[20rem_1fr]">
        <aside ref={keepInView} className="lg:sticky lg:top-(--top)">
          {isMatching && isWaiting ? (
            <div role="status" aria-label="Завантажуємо форму" className="h-[36rem] animate-pulse rounded-3xl bg-line" />
          ) : (
            <CatalogFilters
              key={String(isMatching)}
              filters={filters}
              matching={
                isMatching
                  ? {
                      savedMeasurements: saved,
                      budget: budgetOf(params),
                      budgetError: matching.budgetError,
                      needsDates: matching.missing.includes('dates'),
                      needsFit: matching.missing.includes('fit'),
                      isReady: matching.request !== null,
                      onShow: () => requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'start' })),
                    }
                  : undefined
              }
            />
          )}
        </aside>
        {isMatching ? (
          <section ref={results} aria-labelledby="matching" className="min-w-0 scroll-mt-[calc(var(--header)+0.75rem)]">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <div className="max-w-xl">
                <h2 id="matching" className="text-4xl">
                  Підбір за вас
                </h2>
                <p className="mt-1 text-muted">
                  Скажіть, коли свято і що вам до вподоби. Складемо комплекти з речей, які вільні саме на ці дати.
                </p>
              </div>
              <Button variant="secondary" onClick={() => filters.setMatching(false)}>
                Усі костюми
              </Button>
            </div>
            {isWaiting ? null : matching.request ? (
              <Matches request={matching.request} />
            ) : matching.error ? (
              <Message title="Перевірте фільтри">{matching.error}</Message>
            ) : (
              <Message title="Ще трохи, і підберемо">
                Лишилося вказати: {matching.missing.map((item) => MISSING[item]).join(', ')}. Решта за бажанням.
              </Message>
            )}
          </section>
        ) : isFamily ? (
          <FamilySets query={params.get('q') ?? ''} onReset={reset} />
        ) : (
          <section aria-label="Знайдені костюми">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="text-muted">
                {data && !error && `Знайдено ${plural(data.total, 'костюм', 'костюми', 'костюмів')}`}
              </p>
              <select
                aria-label="Сортування"
                className={`${inputClass} max-w-56`}
                value={params.get('sort') ?? ''}
                onChange={(event) => update({ sort: event.target.value })}
              >
                <option value="">Найдоречніші</option>
                <option value="popular">Найпопулярніші</option>
                <option value="rating">З найвищою оцінкою</option>
                <option value="price-asc">Спершу дешевші</option>
                <option value="price-desc">Спершу дорожчі</option>
                <option value="newest">Спершу нові</option>
              </select>
            </div>

            {error ? (
              <Message title="Перевірте фільтри" action={<Button onClick={reset}>Скинути фільтри</Button>}>
                {error}
              </Message>
            ) : catalog.isError ? (
              <Message
                title="Каталог не завантажився"
                action={<Button onClick={() => catalog.refetch()}>Спробувати ще раз</Button>}
              >
                {catalog.error.message}
              </Message>
            ) : !data ? (
              <CostumeGridSkeleton />
            ) : data.items.length === 0 ? (
              <Message title="Нічого не знайшлося" action={<Button onClick={reset}>Скинути фільтри</Button>}>
                Спробуйте інший колір, дати, розмір або коротший запит.
              </Message>
            ) : (
              <div className={catalog.isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
                <CostumeGrid costumes={data.items} />
                <Pager {...data} onChange={(page) => update({ page: String(page) })} />
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}

/** Сімейні теми. Шукаємо за назвою теми або костюма, який до неї входить. */
function FamilySets({ query, onReset }: { query: string; onReset: () => void }) {
  const { data, error, refetch } = useQuery(familiesOptions);
  const text = query.trim().toLowerCase();
  const sets = data?.filter(({ title, costumes }) =>
    [title, ...costumes.map((costume) => costume.title)].some((name) =>
      `${name} ${translate(name)}`.toLowerCase().includes(text),
    ),
  );
  return (
    <section aria-label="Сімейні теми">
      <p role="status" className="mb-6 flex min-h-11 items-center text-muted">
        {sets && `Знайдено ${plural(sets.length, 'сімейну тему', 'сімейні теми', 'сімейних тем')}`}
      </p>
      {error ? (
        <Message title="Теми не завантажилися" action={<Button onClick={() => refetch()}>Спробувати ще раз</Button>}>
          {error.message}
        </Message>
      ) : !sets ? (
        <CostumeGridSkeleton count={4} />
      ) : sets.length === 0 ? (
        <Message title="Нічого не знайшлося" action={<Button onClick={onReset}>Скинути фільтри</Button>}>
          Спробуйте коротший запит.
        </Message>
      ) : (
        <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2">
          {sets.map((set) => (
            <li key={set.id}>
              <FamilyCard set={set} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
