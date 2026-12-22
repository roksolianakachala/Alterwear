import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CostumeGrid, CostumeGridSkeleton } from '@/entities/costume/costume-grid';
import { catalogOptions, themesOptions } from '@/entities/costume/queries';
import { plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { buttonClass } from '@/shared/ui/button';
import { CLOAKS, MASKS, type CloakColor, type MaskColor } from '@/widgets/showroom/looks';

// Бібліотека 3D велика, тому вантажиться окремо й не затримує текст.
const Showroom = lazy(() => import('@/widgets/showroom/showroom'));
const rowClass = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4';

export function HomePage() {
  usePageTitle();
  const themes = useQuery(themesOptions);
  const costumes = useQuery(catalogOptions('pageSize=4'));

  return (
    <>
      <Hero />
      {themes.data && (
        <section className="mt-20 sm:mt-28">
          <h2 className="text-3xl sm:text-4xl">Куди збираєтеся?</h2>
          <ul className="mt-8 border-b border-line">
            {themes.data.map((theme) => (
              <li key={theme.slug} className="border-t border-line">
                <Link
                  to={`/catalog?theme=${theme.slug}`}
                  className="group grid items-baseline gap-x-8 gap-y-1 py-5 transition-[padding] duration-300 hover:pl-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] sm:py-7"
                >
                  <span className="font-display text-xl font-semibold transition-colors group-hover:text-accent sm:text-2xl">
                    {theme.name}
                  </span>
                  <span className="text-muted">{theme.description}</span>
                  <span className="text-muted">{plural(theme.costumeCount, 'костюм', 'костюми', 'костюмів')}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-20 sm:mt-28">
        <h2 className="text-3xl sm:text-4xl">З чого почати</h2>
        <div className="mt-8">
          {costumes.isPending && <CostumeGridSkeleton count={4} className={rowClass} />}
          {costumes.isError && <p className="text-muted">{costumes.error.message}</p>}
          {costumes.data && <CostumeGrid costumes={costumes.data.items} className={rowClass} />}
        </div>
      </section>
    </>
  );
}

const facts = [
  { title: 'Увесь комплект', text: 'Показуємо костюм, лише якщо на ваші дати вільна кожна його річ.' },
  { title: '15 хвилин на роздуми', text: 'Поки ви вирішуєте, комплект зарезервовано й ніхто інший його не візьме.' },
  { title: 'Річ зіпсувалась?', text: 'Менеджер запропонує заміну, а погодитися чи ні, вирішуєте ви.' },
];

function Hero() {
  const track = useRef<HTMLElement>(null);
  const [cloak, setCloak] = useState<CloakColor>('бордовий');
  const [mask, setMask] = useState<MaskColor>('золотий');

  return (
    <section ref={track} className="relative -mt-(--header) ml-[calc(50%-50cqw)] w-[100cqw]">
      <div className="sticky top-0 h-svh overflow-hidden">
        <Suspense fallback={null}>
          <Showroom cloak={cloak} mask={mask} track={track} />
        </Suspense>
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-ground via-ground/80 to-transparent lg:h-32 lg:via-transparent" />
      </div>

      <div className="relative -mt-[100svh]">
        <div className="relative mx-auto flex h-svh max-w-7xl flex-col justify-end px-4 pb-8 sm:px-6 lg:justify-center lg:pb-0">
          <h1 className="max-w-xl text-[2rem] leading-[1.08] sm:text-5xl xl:text-6xl">Ким будете цього вечора?</h1>
          <p className="mt-4 max-w-md text-ink/80 sm:text-lg">
            Прокат костюмів цілими комплектами: від маски до плаща, на дати, які потрібні вам.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link to="/matching" className={buttonClass()}>
              Підібрати образ
            </Link>
            <Link to="/catalog" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              Переглянути костюми
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3 lg:absolute lg:right-6 lg:bottom-10 lg:mt-0 lg:flex-col">
            <Swatches label="Плащ" options={CLOAKS} value={cloak} onChange={setCloak} />
            <Swatches label="Маска" options={MASKS} value={mask} onChange={setMask} />
          </div>
        </div>
        <div className="mx-auto flex min-h-svh max-w-7xl flex-col justify-end px-4 pb-12 sm:px-6 lg:items-end lg:justify-center lg:pb-0">
          <div className="max-w-md">
            <h2 className="text-3xl leading-tight sm:text-4xl">Образ збирається цілком</h2>
            <dl className="mt-6">
              {facts.map(({ title, text }) => (
                <div key={title} className="border-t border-ink/20 py-4">
                  <dt className="text-lg font-bold">{title}</dt>
                  <dd className="mt-1 text-ink/75">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

type SwatchesProps<Name extends string> = {
  label: string;
  options: Record<Name, { swatch: string }>;
  value: Name;
  onChange: (name: Name) => void;
};

function Swatches<Name extends string>({ label, options, value, onChange }: SwatchesProps<Name>) {
  return (
    <div role="group" aria-label={`Колір: ${label}`}>
      <p className="text-sm">
        <span className="text-muted">{label}:</span> {value}
      </p>
      <div className="mt-1 -ml-1.5 flex">
        {(Object.keys(options) as Name[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            aria-pressed={name === value}
            onClick={() => onChange(name)}
            className="group grid size-11 place-items-center rounded-full"
          >
            <span
              style={{ background: options[name].swatch }}
              className="size-7 rounded-full border border-ink/40 outline-2 outline-offset-3 outline-transparent transition group-hover:scale-110 group-aria-pressed:outline-accent"
            />
          </button>
        ))}
      </div>
    </div>
  );
}
