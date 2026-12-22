import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ModelName } from '@/entities/costume/models';
import { CLOAKS, CROWNS, GOWNS } from './looks';
import type { Outfit } from './outfit';
import { createRoyalGown } from './outfits/royal-gown';
import { createStage, type Stage } from './stage';
import { Swatches } from './swatches';

type Look = Record<string, string>;
/** item: назва речі на складі, з якою пов'язана ця частина моделі. */
type Part = { label: string; item: string; options: Record<string, { swatch: string }> };
type Model = { create: () => Outfit<Look>; parts: Record<string, Part>; look: Look };

/** Назви кольорів у списках і в моделі однакові, тому тип вигляду тут можна послабити. */
const model = <T extends Look>(create: () => Outfit<T>, look: T, parts: Record<keyof T & string, Part>): Model => ({
  create: create as unknown as () => Outfit<Look>,
  look,
  parts,
});

const models: Record<ModelName, Model> = {
  'royal-gown': model(
    createRoyalGown,
    { gown: 'бордовий', crown: 'золотий', cloak: 'чорний' },
    {
      gown: { label: 'Сукня', item: 'Королівська сукня', options: GOWNS },
      crown: { label: 'Корона', item: 'Корона', options: CROWNS },
      cloak: { label: 'Плащ', item: 'Оксамитовий плащ', options: CLOAKS },
    },
  ),
};

function withColors(look: Look, parts: Model['parts'], colors: ReadonlyMap<string, string>): Look {
  return Object.fromEntries(
    Object.entries(look).map(([part, color]) => {
      const chosen = colors.get(parts[part]?.item ?? '');
      return [part, chosen && parts[part] && chosen in parts[part].options ? chosen : color];
    }),
  );
}

const buttonClass =
  'grid size-11 place-items-center rounded-full border border-ink/25 bg-ground/60 text-2xl not-italic transition hover:border-ink disabled:opacity-35';
const ZOOM_STEP = 0.5;

type Props = {
  name: ModelName;
  /** Кольори речей ззовні, наприклад із конструктора. Тоді власних кнопок кольору немає. */
  colors?: ReadonlyMap<string, string>;
  children: ReactNode;
};

/** Жива модель костюма: її можна крутити, наближати й перефарбовувати. children це знімок, поки модель готується. */
export default function CostumeModel({ name, colors, children }: Props) {
  const { create, parts, look: firstLook } = models[name];
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage<Look>>(null);
  const [ownLook, setLook] = useState(firstLook);
  const look = colors ? withColors(ownLook, parts, colors) : ownLook;
  const lookKey = JSON.stringify(look);
  const [zoom, setZoom] = useState(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let created: Stage<Look>;
    try {
      created = createStage(element, create(), { isStill, view: 'viewer', onReady: () => setIsReady(true) });
    } catch {
      // Немає WebGL: лишається знімок костюма.
      return;
    }
    stage.current = created;
    return () => {
      created.dispose();
      stage.current = null;
    };
  }, [create]);

  useEffect(() => stage.current?.setLook(JSON.parse(lookKey) as Look), [lookKey, create]);
  useEffect(() => stage.current?.setZoom(zoom), [zoom]);

  return (
    <div inert={!isReady}>
      <div className="relative">
        {children}
        <canvas
          ref={canvas}
          tabIndex={0}
          role="img"
          aria-label="Об'ємна модель костюма. Стрілки вліво та вправо повертають її."
          className={`absolute inset-0 size-full cursor-grab touch-pan-y rounded-3xl transition-opacity duration-700 active:cursor-grabbing ${isReady ? '' : 'opacity-0'}`}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') stage.current?.turn(-0.4);
            if (event.key === 'ArrowRight') stage.current?.turn(0.4);
          }}
        />
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <button
            type="button"
            aria-label="Наблизити"
            disabled={zoom === 1}
            onClick={() => setZoom(zoom + ZOOM_STEP)}
            className={buttonClass}
          >
            +
          </button>
          <button
            type="button"
            aria-label="Віддалити"
            disabled={zoom === 0}
            onClick={() => setZoom(zoom - ZOOM_STEP)}
            className={buttonClass}
          >
            −
          </button>
        </div>
        <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-sm text-ink/70">
          Потягніть, щоб повернути
        </p>
      </div>
      {!colors && (
        <div className="mt-3 flex flex-wrap gap-x-7 gap-y-2">
          {Object.entries(parts).map(([part, { label, options }]) => (
            <Swatches
              key={part}
              label={label}
              options={options}
              value={look[part] ?? ''}
              onChange={(color) => setLook({ ...look, [part]: color })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
