import { useQuery } from '@tanstack/react-query';
import { CostumeGrid, CostumeGridSkeleton } from '@/entities/costume/costume-grid';
import { catalogOptions } from '@/entities/costume/queries';
import { CatalogFilters } from '@/features/catalog-filters/catalog-filters';
import { useCatalogFilters } from '@/features/catalog-filters/use-catalog-filters';
import { plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { inputClass } from '@/shared/ui/field';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';

export function CatalogPage() {
  usePageTitle('Каталог');
  const filters = useCatalogFilters();
  const { params, update, reset, error } = filters;
  const catalog = useQuery({ ...catalogOptions(params.toString()), enabled: error === null });
  const data = catalog.data;

  return (
    <>
      <h1 className="mt-6 text-5xl sm:text-6xl">Каталог костюмів</h1>
      <div className="mt-6 grid items-start gap-6 lg:mt-8 lg:gap-10 lg:grid-cols-[19rem_1fr]">
        <aside className="lg:sticky lg:top-[calc(var(--header)+0.75rem)] lg:max-h-[calc(100svh-var(--header)-1.5rem)] lg:overflow-y-auto lg:rounded-3xl lg:pr-1.5 lg:[scrollbar-color:var(--color-gold)_transparent] lg:[scrollbar-width:thin]">
          <CatalogFilters filters={filters} />
        </aside>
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
      </div>
    </>
  );
}
