import type { ReactNode, Ref } from 'react';

const buttonClass =
  'grid size-11 place-items-center rounded-full border border-ink/25 bg-ground/60 text-2xl not-italic transition hover:border-ink disabled:opacity-35';
const ZOOM_STEP = 0.5;

type Props = {
  canvas: Ref<HTMLCanvasElement>;
  label: string;
  isReady: boolean;
  zoom: number;
  onZoom: (zoom: number) => void;
  onTurn: (angle: number) => void;
  /** Те, що видно, поки модель готується. Воно ж задає розмір. */
  children: ReactNode;
};

/** Рамка об'ємної моделі: полотно, наближення та поворот. */
export function ModelViewer({ canvas, label, isReady, zoom, onZoom, onTurn, children }: Props) {
  return (
    <div data-theme="dark" className="relative" inert={!isReady}>
      {children}
      <canvas
        ref={canvas}
        tabIndex={0}
        role="img"
        aria-label={`${label}. Стрілки вліво та вправо повертають модель.`}
        className={`absolute inset-0 size-full cursor-grab touch-pan-y rounded-3xl transition-opacity duration-700 active:cursor-grabbing ${isReady ? '' : 'opacity-0'}`}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') onTurn(-0.4);
          if (event.key === 'ArrowRight') onTurn(0.4);
        }}
      />
      <div className="absolute top-3 right-3 flex flex-col gap-2">
        <button
          type="button"
          aria-label="Наблизити"
          disabled={zoom === 1}
          onClick={() => onZoom(zoom + ZOOM_STEP)}
          className={buttonClass}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Віддалити"
          disabled={zoom === 0}
          onClick={() => onZoom(zoom - ZOOM_STEP)}
          className={buttonClass}
        >
          −
        </button>
      </div>
      <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-sm text-ink/70 text-shadow-sm">
        Потягніть, щоб повернути
      </p>
    </div>
  );
}
