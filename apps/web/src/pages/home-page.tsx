import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CostumeGrid, CostumeGridSkeleton } from '@/entities/costume/costume-grid';
import { catalogOptions, themesOptions } from '@/entities/costume/queries';
import { familiesOptions } from '@/entities/family/families';
import { SetList } from '@/entities/family/set-list';
import { useTheme } from '@/shared/lib/theme';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { buttonClass } from '@/shared/ui/button';
import { Handwriting } from '@/shared/ui/handwriting';
import { CLOAKS, MASKS, type CloakColor, type MaskColor } from '@/widgets/showroom/looks';
import { Swatches } from '@/widgets/showroom/swatches';
import { ThemeList } from '@/widgets/theme-list';

// Бібліотека 3D велика, тому вантажиться окремо й не затримує текст.
const loadShowroom = () => import('@/widgets/showroom/showroom');
const Showroom = lazy(loadShowroom);
const rowClass = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4';

export function HomePage() {
  usePageTitle();
  const themes = useQuery(themesOptions);
  const costumes = useQuery(catalogOptions('pageSize=48'));
  const families = useQuery(familiesOptions);

  return (
    <>
      <Hero />
      {themes.data && (
        <section className="mt-20 sm:mt-28">
          <h2 className="text-5xl sm:text-6xl">Куди збираєтеся?</h2>
          <ThemeList themes={themes.data} costumes={costumes.data?.items ?? []} />
        </section>
      )}

      {families.data && families.data.length > 0 && (
        <section className="mt-20 sm:mt-28">
          <h2 className="mb-8 text-5xl sm:text-6xl">Усією родиною</h2>
          <SetList sets={families.data} />
        </section>
      )}

      <section className="mt-20 sm:mt-28">
        <h2 className="text-5xl sm:text-6xl">З чого почати</h2>
        <div className="mt-8">
          {costumes.isPending && <CostumeGridSkeleton count={4} className={rowClass} />}
          {costumes.isError && <p className="text-muted">{costumes.error.message}</p>}
          {costumes.data && <CostumeGrid costumes={costumes.data.items.slice(0, 4)} className={rowClass} />}
        </div>
      </section>
    </>
  );
}

/** Завіса відкривається один раз за відвідування. */
let hasOpened = false;

const facts = [
  { title: 'Увесь комплект', text: 'Показуємо костюм, лише якщо на ваші дати вільна кожна його річ.' },
  { title: '15 хвилин на роздуми', text: 'Поки ви вирішуєте, комплект зарезервовано й ніхто інший його не візьме.' },
  { title: 'Річ зіпсувалась?', text: 'Менеджер запропонує заміну, а погодитися чи ні, вирішуєте ви.' },
];

function Hero() {
  // Код сцени вантажимо одразу, щоб він був готовий вчасно.
  useEffect(() => void loadShowroom(), []);
  const suffix = useTheme() === 'light' ? '-light' : '';
  const track = useRef<HTMLElement>(null);
  const [cloak, setCloak] = useState<CloakColor>('бордовий');
  const [mask, setMask] = useState<MaskColor>('золотий');
  // Сцену запускаємо, коли заголовок дописано: разом вони заважали б одне одному.
  const [isWritten, setIsWritten] = useState(false);
  const onWritten = useCallback(() => setIsWritten(true), []);
  const [isOpening] = useState(!hasOpened);
  useEffect(() => {
    hasOpened = true;
  }, []);

  return (
    <section ref={track} className="relative bg-ground -mt-(--header) ml-[calc(50%-50cqw)] w-[100cqw]">
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* Готовий кадр тієї самої сцени: його видно одразу, поки жива тканина готується. */}
        <picture>
          <source media="(min-aspect-ratio: 1/1) and (min-width: 40rem)" srcSet={`/showroom/cloak-wide${suffix}.webp`} />
          <img
            src={`/showroom/cloak-tall${suffix}.webp`}
            alt=""
            fetchPriority="high"
            className="absolute top-0 left-1/2 h-full max-w-none -translate-x-1/2 wide:left-[70%]"
          />
        </picture>
        <Suspense fallback={null}>{isWritten && <Showroom cloak={cloak} mask={mask} track={track} />}</Suspense>
        <div className="absolute inset-y-0 left-0 hidden w-3/5 bg-linear-to-r from-ground/75 to-transparent wide:block in-data-[theme=light]:from-ground/20" />
        {['left-0 origin-left wide:[--gathered:0.03]', 'right-0 origin-right wide:[--gathered:0.05]'].map((side) => (
          <div
            key={side}
            aria-hidden="true"
            style={isOpening ? undefined : { animation: 'none' }}
            className={`curtain curtain-half [--gathered:0] ${side}`}
          />
        ))}
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-ground via-ground/85 to-transparent wide:h-32 wide:via-transparent" />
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
            <Link to="/catalog?for=me" className={buttonClass()}>
              Підібрати образ
            </Link>
            <Link to="/catalog" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              Переглянути костюми
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-8 gap-y-3 wide:absolute wide:top-[calc(100svh-1.5rem)] wide:right-[max(1rem,3cqw)] wide:mt-0 wide:-translate-y-full wide:flex-col wide:rounded-2xl wide:bg-ground/55 wide:p-3">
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
