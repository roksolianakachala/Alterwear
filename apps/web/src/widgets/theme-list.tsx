import type { CostumeCard, Theme } from '@alterwear/shared';
import { useRef, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { usePictureOf } from '@/entities/costume/models';
import { plural } from '@/shared/lib/format';

/** Скільки разів повторити стрічку, щоб вона була довшою за екран. */
const REPEATS = 4;

/** Тематики. Під курсором рядок вкриває оксамитова стрічка з костюмами, вона заходить з того боку, що й курсор. */
export function ThemeList({ themes, costumes }: { themes: Theme[]; costumes: CostumeCard[] }) {
  const pictureOf = usePictureOf();
  return (
    <ul className="mt-8 border-b border-line">
      {themes.map((theme) => (
        <ThemeRow
          key={theme.slug}
          theme={theme}
          pictures={costumes
            .filter((costume) => costume.imageUrl && costume.themes.some(({ slug }) => slug === theme.slug))
            .map((costume) => pictureOf(costume.imageUrl!))}
        />
      ))}
    </ul>
  );
}

function ThemeRow({ theme, pictures }: { theme: Theme; pictures: string[] }) {
  const band = useRef<HTMLSpanElement>(null);
  const side = (event: PointerEvent) => {
    const { top, height } = event.currentTarget.getBoundingClientRect();
    return event.clientY - top < height / 2 ? '-101%' : '101%';
  };
  const enter = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !band.current) return;
    band.current.style.transition = 'none';
    band.current.style.setProperty('--from', side(event));
    // Читання розміру змушує браузер застосувати початкове місце до початку руху.
    void band.current.offsetHeight;
    band.current.style.transition = '';
  };
  const leave = (event: PointerEvent) => band.current?.style.setProperty('--from', side(event));

  return (
    <li className="border-t border-line">
      <Link
        to={`/catalog?theme=${theme.slug}`}
        onPointerEnter={enter}
        onPointerLeave={leave}
        className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 overflow-hidden py-5 sm:py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto]"
      >
        <span className="font-display text-4xl leading-tight sm:text-5xl">{theme.name}</span>
        <span className="order-last col-span-2 text-muted md:order-none md:col-span-1">{theme.description}</span>
        <span className="flex items-center gap-4">
          <span className="hidden text-muted lg:inline">{plural(theme.costumeCount, 'костюм', 'костюми', 'костюмів')}</span>
          <span className="flex -space-x-4">
            {pictures.slice(0, 3).map((url) => (
              <img
                key={url}
                src={url}
                alt=""
                loading="lazy"
                className="size-13 rounded-full border-2 border-ground object-cover object-[50%_20%]"
              />
            ))}
          </span>
        </span>
        <span
          ref={band}
          aria-hidden="true"
          className="curtain absolute inset-0 flex translate-y-(--from) items-center overflow-hidden transition-transform duration-500 ease-out [--from:101%] group-hover:translate-y-0 group-focus-visible:translate-y-0 motion-reduce:transition-none"
        >
          <span className="flex shrink-0 [animation:drift_38s_linear_infinite_paused] group-hover:[animation-play-state:running] motion-reduce:animate-none">
            {Array.from({ length: REPEATS * 2 }, (_, index) => (
              <span key={index} className="flex shrink-0 items-center">
                <span className="px-6 font-display text-5xl leading-tight whitespace-nowrap text-cream">{theme.name}</span>
                {pictures.slice(0, 3).map((url) => (
                  <img
                    key={url}
                    src={url}
                    alt=""
                    loading="lazy"
                    className="mx-2 h-16 w-36 rounded-full object-cover object-[50%_18%]"
                  />
                ))}
              </span>
            ))}
          </span>
        </span>
      </Link>
    </li>
  );
}
