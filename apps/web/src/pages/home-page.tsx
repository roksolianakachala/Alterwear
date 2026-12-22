import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { CostumeGrid, CostumeGridSkeleton } from '@/entities/costume/costume-grid';
import { catalogOptions, themesOptions } from '@/entities/costume/queries';
import { plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { buttonClass } from '@/shared/ui/button';

const heroImages = ['venetian-domino', 'royal-gown', 'space-explorer'];
const rowClass = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4';

export function HomePage() {
  usePageTitle();
  const themes = useQuery(themesOptions);
  const costumes = useQuery(catalogOptions('pageSize=4'));

  return (
    <>
      <section className="overflow-hidden rounded-[2rem] bg-ink text-white">
        <div className="grid items-end gap-8 lg:grid-cols-[1.1fr_1fr]">
          <div className="px-6 pt-10 sm:px-12 sm:pt-16 lg:pb-16">
            <h1 className="text-4xl leading-[1.12] sm:text-5xl xl:text-6xl">Ким будете цього вечора?</h1>
            <p className="mt-5 max-w-md text-lg text-white/80">
              Оберіть образ і дати. Покажемо лише костюми, у яких вільний увесь комплект: від корони до плаща.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link to="/matching" className={buttonClass('gold')}>
                Підібрати образ
              </Link>
              <Link to="/catalog" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                Переглянути костюми
              </Link>
            </div>
          </div>
          <div className="flex h-64 gap-3 px-6 sm:h-96 sm:px-12 lg:h-[30rem] lg:pl-0" aria-hidden="true">
            {heroImages.map((image, index) => (
              <img
                key={image}
                src={`/costumes/${image}.svg`}
                alt=""
                className={`min-w-0 flex-1 rounded-t-full object-cover ${['mt-20', 'mt-6', 'mt-32'][index]}`}
              />
            ))}
          </div>
        </div>
      </section>

      {themes.data && (
        <section className="mt-16">
          <h2 className="text-2xl sm:text-3xl">Куди збираєтеся?</h2>
          <ul className="mt-6 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {themes.data.map((theme) => (
              <li key={theme.slug} className="border-t border-line">
                <Link to={`/catalog?theme=${theme.slug}`} className="group block py-5">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-xl font-bold group-hover:text-curtain">{theme.name}</span>
                    <span className="text-sm text-muted">
                      {plural(theme.costumeCount, 'костюм', 'костюми', 'костюмів')}
                    </span>
                  </span>
                  <span className="mt-1 block text-muted">{theme.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-16">
        <h2 className="text-2xl sm:text-3xl">З чого почати</h2>
        <div className="mt-6">
          {costumes.isPending && <CostumeGridSkeleton count={4} className={rowClass} />}
          {costumes.isError && <p className="text-muted">{costumes.error.message}</p>}
          {costumes.data && <CostumeGrid costumes={costumes.data.items} className={rowClass} />}
        </div>
      </section>
    </>
  );
}
