import { useId, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { inputClass } from './field';

/** Межі світлоти в палітрі, у відсотках. На самих краях відтінку вже не видно. */
const LIGHTEST = 92;
const DARKEST = 10;
const SATURATION = 72;

type Spot = { hue: number; lightness: number; saturation: number; isGrey: boolean };

function toHex({ hue, lightness, saturation, isGrey }: Spot) {
  const l = lightness / 100;
  const strength = ((isGrey ? 0 : saturation) / 100) * Math.min(l, 1 - l);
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
  const lightness = (max + max - range) / 2;
  return {
    hue: range === 0 ? 0 : (sector * 60 + 360) % 360,
    lightness: Math.max(DARKEST, Math.min(LIGHTEST, lightness * 100)),
    saturation: range === 0 ? 0 : (range / (1 - Math.abs(2 * lightness - 1))) * 100,
    isGrey: range < 0.09,
  };
}

const share = (value: number) => Math.max(0, Math.min(1, value));

type Props = {
  /** Код кольору або порожній рядок, коли нічого не вибрано. */
  value: string;
  /** Назва відтінку для екранного диктора. */
  valueText: string;
  /** Поки палець чи курсор рухається. undefined, коли рух закінчився. */
  onDraft?: (shade: string | undefined) => void;
  onChange: (shade: string) => void;
  /** Додає насиченість і поле для точного коду. */
  isPrecise?: boolean;
};

/** Відріз тканини на карнизі, на якому можна вибрати будь-який відтінок. */
export function ColorCurtain({ value, valueText, onDraft, onChange, isPrecise = false }: Props) {
  const [draft, setDraft] = useState<Spot>();
  // Код не пам'ятає відтінку сірого кольору, тому останнє вибране місце тримаємо окремо.
  const [last, setLast] = useState<{ spot: Spot; hex: string }>();
  const [text, setText] = useState<string>();
  const [codeError, setCodeError] = useState(false);
  const errorId = useId();

  const spot = draft ?? (last?.hex === value ? last.spot : value ? toSpot(value) : undefined);
  const shown = draft ? toHex(draft) : value;

  const preview = (next: Spot) => {
    setDraft(next);
    onDraft?.(toHex(next));
    return next;
  };
  const commit = (next: Spot) => {
    setText(undefined);
    setCodeError(false);
    const hex = toHex(next);
    setLast({ spot: next, hex });
    setDraft(undefined);
    onDraft?.(undefined);
    onChange(hex);
  };
  const saturation = isPrecise && spot && !spot.isGrey ? spot.saturation : SATURATION;
  const pick = (event: PointerEvent<HTMLElement>, isGrey: boolean) => {
    const box = event.currentTarget.getBoundingClientRect();
    const down = share((event.clientY - box.top) / box.height);
    return preview({
      hue: isGrey ? 0 : Math.min(359, share((event.clientX - box.left) / box.width) * 360),
      lightness: LIGHTEST - down * (LIGHTEST - DARKEST),
      saturation,
      isGrey,
    });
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
    onPointerCancel: () => {
      setDraft(undefined);
      onDraft?.(undefined);
    },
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
      const from = spot && spot.isGrey === isGrey ? spot : { hue: 0, lightness: 45 };
      preview({
        hue: isGrey ? 0 : (from.hue + step[0] + 360) % 360,
        lightness: Math.max(DARKEST, Math.min(LIGHTEST, from.lightness + step[1])),
        saturation,
        isGrey,
      });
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

  return (
    <div>
      {/* Карниз, на якому висить тканина. */}
      <div aria-hidden="true" className="h-1.5 rounded-full bg-linear-to-b from-[#f3cf7e] to-[#9a6420] shadow-md" />
      <div className={`mx-1.5 flex gap-1.5 ${isPrecise ? 'h-28' : 'h-36'}`}>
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
      {isPrecise && (
        <div className="mt-3 grid grid-cols-[1fr_8.5rem] items-end gap-4">
          <label className="block text-sm">
            <span className="font-semibold">Насиченість</span>
            <input
              type="range"
              min={5}
              max={100}
              disabled={!spot || spot.isGrey}
              value={Math.round(saturation)}
              style={{ '--done': `${((saturation - 5) / 95) * 100}%` } as CSSProperties}
              onChange={(event) => spot && preview({ ...spot, saturation: event.target.valueAsNumber })}
              onPointerUp={() => draft && commit(draft)}
              onKeyUp={() => draft && commit(draft)}
              onBlur={() => draft && commit(draft)}
              className="rail disabled:opacity-40"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-semibold">Код кольору</span>
            <input
              className={inputClass}
              maxLength={9}
              spellCheck={false}
              autoComplete="off"
              placeholder="#8a2be2"
              value={text ?? shown}
              onChange={(event) => {
                const typed = event.target.value.trim().toLowerCase();
                setText(typed);
                const isCode = /^#?[0-9a-f]{6}$/.test(typed);
                if (isCode || typed === '') setCodeError(false);
                if (isCode) onChange(typed.startsWith('#') ? typed : `#${typed}`);
              }}
              aria-invalid={codeError}
              aria-describedby={codeError ? errorId : undefined}
              // Неправильний код лишається в полі, щоб його можна було виправити.
              onBlur={() => {
                const isWrong = Boolean(text) && !/^#?[0-9a-f]{6}$/.test(text ?? '');
                setCodeError(isWrong);
                if (!isWrong) setText(undefined);
              }}
            />
          </label>
          {codeError && (
            <p id={errorId} role="alert" className="col-span-2 text-sm text-accent">
              Код кольору: # і шість знаків, цифри або літери від a до f. Наприклад, #8a2be2.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
