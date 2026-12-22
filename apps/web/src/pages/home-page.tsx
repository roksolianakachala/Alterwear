import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CostumeGrid, CostumeGridSkeleton } from '@/entities/costume/costume-grid';
import { catalogOptions, themesOptions } from '@/entities/costume/queries';
import { plural } from '@/shared/lib/format';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { buttonClass } from '@/shared/ui/button';
import { Handwriting } from '@/shared/ui/handwriting';
import { CLOAKS, MASKS, type CloakColor, type MaskColor } from '@/widgets/showroom/looks';

// Бібліотека 3D велика, тому вантажиться окремо й не затримує текст.
const loadShowroom = () => import('@/widgets/showroom/showroom');
const Showroom = lazy(loadShowroom);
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
          <h2 className="text-5xl sm:text-6xl">Куди збираєтеся?</h2>
          <ul className="mt-8 border-b border-line">
            {themes.data.map((theme) => (
              <li key={theme.slug} className="border-t border-line">
                <Link
                  to={`/catalog?theme=${theme.slug}`}
                  className="group grid items-baseline gap-x-8 gap-y-1 py-5 transition-[padding] duration-300 hover:pl-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] sm:py-7"
                >
                  <span className="font-display text-4xl leading-tight transition-colors group-hover:text-accent sm:text-5xl">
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
        <h2 className="text-5xl sm:text-6xl">З чого почати</h2>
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
  // Код сцени вантажимо одразу, щоб він був готовий вчасно.
  useEffect(() => void loadShowroom(), []);
  const track = useRef<HTMLElement>(null);
  const [cloak, setCloak] = useState<CloakColor>('бордовий');
  const [mask, setMask] = useState<MaskColor>('золотий');
  // Сцену запускаємо, коли заголовок дописано: разом вони заважали б одне одному.
  const [isWritten, setIsWritten] = useState(false);
  const onWritten = useCallback(() => setIsWritten(true), []);

  return (
    <section ref={track} className="relative -mt-(--header) ml-[calc(50%-50cqw)] w-[100cqw]">
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* Готовий кадр тієї самої сцени: його видно одразу, поки жива тканина готується. */}
        <picture>
          <source media="(min-aspect-ratio: 1/1) and (min-width: 40rem)" srcSet="/showroom/cloak-wide.webp" />
          <img
            src="/showroom/cloak-tall.webp"
            alt=""
            fetchPriority="high"
            className="absolute top-0 left-1/2 h-full max-w-none -translate-x-1/2 wide:left-[70%]"
          />
        </picture>
        <Suspense fallback={null}>
          {isWritten && <Showroom cloak={cloak} mask={mask} track={track} />}
        </Suspense>
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-ground via-ground/80 to-transparent wide:h-32 wide:via-transparent" />
        <div className="absolute inset-y-0 left-0 hidden w-3/5 bg-linear-to-r from-ground/75 to-transparent wide:block" />
      </div>

      <div className="relative -mt-[100svh]">
        <div className="mx-auto flex h-svh max-w-7xl flex-col justify-end px-4 pb-6 sm:px-6 wide:justify-center wide:pt-(--header) wide:pb-4 lg:wide:pt-0">
          <h1 className="text-[clamp(2.4rem,14cqw,5.5rem)] leading-[1.02] wide:max-w-[48cqw] wide:text-[clamp(2.4rem,min(8cqw,18svh),7rem)]">
            <Handwriting text="Ким будете цього вечора?" onWritten={onWritten} />
          </h1>
          <p className="mt-3 max-w-md text-ink/80 sm:text-lg wide:max-w-[min(28rem,46cqw)]">
            Прокат костюмів цілими комплектами: від маски до плаща, на дати, які потрібні вам.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1">
            <Link to="/matching" className={buttonClass()}>
              Підібрати образ
            </Link>
            <Link to="/catalog" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              Переглянути костюми
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-8 gap-y-3 wide:absolute wide:top-[calc(100svh-1.5rem)] wide:right-[max(1rem,3cqw)] wide:mt-0 wide:-translate-y-full wide:flex-col">
            <Swatches label="Плащ" options={CLOAKS} value={cloak} onChange={setCloak} />
            <Swatches label="Маска" options={MASKS} value={mask} onChange={setMask} />
          </div>
        </div>
        <div className="flex min-h-svh flex-col justify-end wide:justify-center">
          <div className="mx-auto flex w-full max-w-7xl flex-col bg-linear-to-t from-ground from-70% to-transparent px-4 pt-24 pb-10 sm:px-6 wide:items-end wide:bg-none wide:py-8">
            <div className="max-w-md wide:max-w-[min(28rem,42cqw)]">
              <h2 className="text-4xl sm:text-6xl">Образ збирається цілком</h2>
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
