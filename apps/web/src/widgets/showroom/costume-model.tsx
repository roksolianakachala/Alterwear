import { useEffect, useRef, useState, type ReactNode } from 'react';
import { loadModel, withColors, type Look, type Model } from './models';
import { createStage, type Stage } from './stage';
import { Swatches } from './swatches';

const buttonClass =
  'grid size-11 place-items-center rounded-full border border-ink/25 bg-ground/60 text-2xl not-italic transition hover:border-ink disabled:opacity-35';
const ZOOM_STEP = 0.5;

type Props = {
  /** Назва готової моделі або адреса завантаженого файлу. */
  source: string;
  /** Кольори речей ззовні, наприклад із конструктора. Тоді власних кнопок кольору немає. */
  colors?: ReadonlyMap<string, string>;
  children: ReactNode;
};

/** Жива модель костюма: її можна крутити, наближати й перефарбовувати. children це знімок, поки модель готується. */
export default function CostumeModel({ source, colors, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage<Look>>(null);
  const [model, setModel] = useState<Model>();
  const [ownLook, setLook] = useState<Look>();
  const look = model && (colors ? withColors(model, colors) : (ownLook ?? model.look));
  const lookKey = JSON.stringify(look);
  const [zoom, setZoom] = useState(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isGone = false;
    // Без зв'язку модель не завантажиться, тоді лишається знімок.
    loadModel(source).then(
      (loaded) => !isGone && setModel(loaded),
      () => {},
    );
    return () => {
      isGone = true;
    };
  }, [source]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !model) return;
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let created: Stage<Look>;
    try {
      created = createStage(element, model.create(), { isStill, view: 'viewer', onReady: () => setIsReady(true) });
    } catch {
      // Немає WebGL: лишається знімок костюма.
      return;
    }
    stage.current = created;
    return () => {
      created.dispose();
      stage.current = null;
    };
  }, [model]);

  useEffect(() => {
    if (lookKey) stage.current?.setLook(JSON.parse(lookKey) as Look);
  }, [lookKey, model]);
  useEffect(() => stage.current?.setZoom(zoom), [zoom]);

  return (
    <div inert={!isReady}>
      <div data-theme="dark" className="relative">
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
      {!colors && look && (
        <div className="mt-3 flex flex-wrap gap-x-7 gap-y-2">
          {Object.entries(model.parts).map(([part, { label, options }]) => (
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
