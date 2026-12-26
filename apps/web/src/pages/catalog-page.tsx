import { useQuery } from '@tanstack/react-query';
import { CostumeGrid, CostumeGridSkeleton } from '@/entities/costume/costume-grid';
import { catalogOptions } from '@/entities/costume/queries';
import { familiesOptions } from '@/entities/family/families';
import { FamilyCard } from '@/entities/family/family-card';
import { CatalogFilters } from '@/features/catalog-filters/catalog-filters';
import { useCatalogFilters } from '@/features/catalog-filters/use-catalog-filters';
import { translate } from '@/shared/i18n/translate';
import { plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { inputClass } from '@/shared/ui/field';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';

export function CatalogPage() {
  usePageTitle('Каталог');
  const filters = useCatalogFilters();
  const { params, isFamily, update, reset, error } = filters;
  const catalog = useQuery({ ...catalogOptions(params.toString()), enabled: error === null && !isFamily });
  const data = catalog.data;

  return (
    <>
      <h1 className="mt-6 text-5xl sm:text-6xl">Каталог костюмів</h1>
      <div className="mt-6 grid items-start gap-6 lg:mt-8 lg:gap-10 lg:grid-cols-[19rem_1fr]">
        <aside className="lg:sticky lg:top-[calc(var(--header)+0.75rem)] lg:max-h-[calc(100svh-var(--header)-1.5rem)] lg:overflow-y-auto lg:rounded-3xl lg:pr-1.5 lg:[scrollbar-color:var(--color-gold)_transparent] lg:[scrollbar-width:thin]">
          <CatalogFilters filters={filters} />
        </aside>
        {isFamily ? (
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
