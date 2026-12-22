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

export function CatalogPage() {
  usePageTitle('Каталог');
  const filters = useCatalogFilters();
  const { params, update, reset, error } = filters;
  const catalog = useQuery({ ...catalogOptions(params.toString()), enabled: error === null });
  const data = catalog.data;
  const pages = data ? Math.ceil(data.total / data.pageSize) : 0;

  return (
    <>
      <h1 className="mt-6 text-3xl sm:text-4xl">Каталог костюмів</h1>
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[17rem_1fr]">
        <aside className="lg:sticky lg:top-6">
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
            <Message title="Каталог не завантажився" action={<Button onClick={() => catalog.refetch()}>Спробувати ще раз</Button>}>
              {catalog.error.message}
            </Message>
          ) : !data ? (
            <CostumeGridSkeleton />
          ) : data.items.length === 0 ? (
            <Message title="Нічого не знайшлося" action={<Button onClick={reset}>Скинути фільтри</Button>}>
              Спробуйте інші дати, розмір або коротший запит.
            </Message>
          ) : (
            <div className={catalog.isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
              <CostumeGrid costumes={data.items} />
              {pages > 1 && (
                <nav aria-label="Сторінки каталогу" className="mt-12 flex items-center justify-center gap-4">
                  <Button variant="secondary" disabled={data.page <= 1} onClick={() => update({ page: String(data.page - 1) })}>
                    Назад
                  </Button>
                  <span className="text-muted">
                    {data.page} з {pages}
                  </span>
                  <Button variant="secondary" disabled={data.page >= pages} onClick={() => update({ page: String(data.page + 1) })}>
                    Далі
                  </Button>
                </nav>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
