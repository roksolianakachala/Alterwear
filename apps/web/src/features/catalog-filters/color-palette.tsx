import { closestColors, colorHex } from '@alterwear/shared';
import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';

/** Готові гами: один дотик замість пошуку на палітрі. */
const MOODS = [
  { name: 'Глибокі червоні', shade: '#8f1428' },
  { name: 'Золото й бурштин', shade: '#d99a2b' },
  { name: 'Смарагд і ліс', shade: '#1c6247' },
  { name: 'Море й ніч', shade: '#23408f' },
  { name: 'Фіалки й тіні', shade: '#5b3a94' },
  { name: 'Срібло й перли', shade: '#c9ccd1' },
];

/** Межі світлоти в палітрі, у відсотках. На самих краях відтінку вже не видно. */
const LIGHTEST = 92;
const DARKEST = 10;
const SATURATION = 72;

type Spot = { hue: number; lightness: number; isGrey: boolean };

function toHex({ hue, lightness, isGrey }: Spot) {
  const l = lightness / 100;
  const strength = ((isGrey ? 0 : SATURATION) / 100) * Math.min(l, 1 - l);
  const channel = (shift: number) => {
    const k = (shift + hue / 30) % 12;
    const value = l - strength * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

function toSpot(hex: string): Spot {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  const sector = max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range;
  return {
    hue: range === 0 ? 0 : (sector * 60 + 360) % 360,
    lightness: Math.max(DARKEST, Math.min(LIGHTEST, ((max + max - range) / 2) * 100)),
    isGrey: range < 0.09,
  };
}

const share = (value: number) => Math.max(0, Math.min(1, value));

type Props = { shade: string; available: string[]; onChange: (shade: string) => void };

/** Палітра: відріз тканини, на якому можна вибрати будь-який відтінок. Каталог шукає найближчі кольори. */
export function ColorPalette({ shade, available, onChange }: Props) {
  // Поки палець чи курсор рухається, змінюється лише палітра, а каталог оновлюється наприкінці.
  const [draft, setDraft] = useState<Spot>();

  const spot = draft ?? (shade ? toSpot(shade) : undefined);
  const shown = draft ? toHex(draft) : shade;
  const closest = shown ? closestColors(shown, available) : undefined;

  const commit = (next: Spot) => {
    onChange(toHex(next));
    setDraft(undefined);
  };
  const pick = (event: PointerEvent<HTMLElement>, isGrey: boolean) => {
    const box = event.currentTarget.getBoundingClientRect();
    const down = share((event.clientY - box.top) / box.height);
    const next = {
      hue: isGrey ? 0 : Math.min(359, share((event.clientX - box.left) / box.width) * 360),
      lightness: LIGHTEST - down * (LIGHTEST - DARKEST),
      isGrey,
    };
    setDraft(next);
    return next;
  };
  const drag = (isGrey: boolean) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      pick(event, isGrey);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event, isGrey);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) commit(pick(event, isGrey));
    },
    onPointerCancel: () => setDraft(undefined),
    onKeyDown: (event: KeyboardEvent) => {
      const steps: Record<string, [hue: number, lightness: number]> = {
        ArrowLeft: [-6, 0],
        ArrowRight: [6, 0],
        ArrowUp: [0, 4],
        ArrowDown: [0, -4],
      };
      const step = steps[event.key];
      if (!step) return;
      event.preventDefault();
      const from = spot && spot.isGrey === isGrey ? spot : { hue: 0, lightness: 45, isGrey };
      const next = {
        hue: isGrey ? 0 : (from.hue + step[0] + 360) % 360,
        lightness: Math.max(DARKEST, Math.min(LIGHTEST, from.lightness + step[1])),
        isGrey,
      };
      setDraft(next);
    },
    onKeyUp: () => draft && commit(draft),
    onBlur: () => draft && commit(draft),
  });
  const pin = (isGrey: boolean) =>
    spot?.isGrey === isGrey && (
      <span
        aria-hidden="true"
        style={{
          left: isGrey ? '50%' : `${(spot.hue / 360) * 100}%`,
          top: `${((LIGHTEST - spot.lightness) / (LIGHTEST - DARKEST)) * 100}%`,
          background: shown,
        }}
        className="pointer-events-none absolute size-7 -translate-1/2 rounded-full border-3 border-white shadow-[0_2px_10px_#0009,0_0_0_1px_#0005]"
      />
    );
  const valueText = shown && closest ? `${shown}, ${closest.names[0] ?? ''}` : 'не вибрано';

  return (
    <fieldset>
      <legend className="mb-3 block w-full font-semibold">Колір</legend>
      {/* Карниз, на якому висить тканина. */}
      <div aria-hidden="true" className="h-1.5 rounded-full bg-linear-to-b from-[#f3cf7e] to-[#9a6420] shadow-md" />
      <div className="mx-1.5 flex h-36 gap-1.5">
        <div
          role="slider"
          tabIndex={0}
          aria-label="Відтінок"
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={spot && !spot.isGrey ? Math.round(spot.hue) : 0}
          aria-valuetext={valueText}
          className="palette relative min-w-0 grow cursor-crosshair touch-none rounded-b-2xl"
          {...drag(false)}
        >
          {pin(false)}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Від білого до чорного"
          aria-valuemin={DARKEST}
          aria-valuemax={LIGHTEST}
          aria-valuenow={spot?.isGrey ? Math.round(spot.lightness) : DARKEST}
          aria-valuetext={valueText}
          className="palette-grey relative w-9 shrink-0 cursor-crosshair touch-none rounded-b-2xl"
          {...drag(true)}
        >
          {pin(true)}
        </div>
      </div>

      {closest && closest.names.length > 0 ? (
        <div className="mt-4 text-sm" role="status">
          <p className="text-muted">
            {closest.isClose ? 'Показуємо костюми, де є колір:' : 'Точно такого в прокаті немає. Найсхожіше:'}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
            {closest.names.map((name) => (
              <span key={name} className="inline-flex items-center gap-1.5 font-semibold">
                <span className="size-3.5 rounded-full border border-ink/30" style={{ background: colorHex(name) }} />
                {name}
              </span>
            ))}
          </div>
          <button type="button" onClick={() => onChange('')} className="min-h-11 underline underline-offset-4">
            Будь-який колір
          </button>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Торкніться будь-якого відтінку, і ми знайдемо найближчі.</p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2">
        {MOODS.map((mood) => (
          <button
            key={mood.name}
            type="button"
            aria-pressed={shade === mood.shade}
            onClick={() => onChange(shade === mood.shade ? '' : mood.shade)}
            style={{ '--cloth': mood.shade } as CSSProperties}
            className="cloth flex min-h-14 items-end px-2.5 py-1.5 text-left text-sm leading-tight font-semibold"
          >
            {mood.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
