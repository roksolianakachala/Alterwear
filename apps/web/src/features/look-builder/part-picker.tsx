import type { LookPart } from '@alterwear/shared';
import { colorHex } from '@/shared/lib/color-hex';
import { formatPrice } from '@/shared/lib/format';

const pillClass =
  'flex min-h-11 items-center gap-2.5 rounded-full border border-line px-4 text-left transition hover:border-ink aria-pressed:border-accent aria-pressed:bg-accent/15';

type Props = { part: LookPart; value: string | undefined; onChange: (color: string | undefined) => void };

/** Одна деталь образу: кольори, доплата й те, що заважає їх узяти. */
export function PartPicker({ part, value, onChange }: Props) {
  const conflict = part.options.find((option) => option.color === value)?.conflict;
  return (
    <fieldset className="border-t border-line py-5">
      <legend className="float-left mb-3 w-full font-semibold">
        {part.name}
        {!part.isRequired && <span className="font-normal text-muted"> за бажанням</span>}
      </legend>
      <div className="clear-both flex flex-wrap gap-2">
        {!part.isRequired && (
          <button type="button" aria-pressed={value === undefined} className={pillClass} onClick={() => onChange(undefined)}>
            Без цього
          </button>
        )}
        {part.options.map(({ color, dailyPrice, isFree, conflict: reason }) => (
          <button
            key={color}
            type="button"
            aria-pressed={color === value}
            title={reason ?? undefined}
            className={`${pillClass} ${isFree ? '' : 'opacity-60'}`}
            onClick={() => onChange(color)}
          >
            <span
              aria-hidden="true"
              className="size-5 shrink-0 rounded-full border border-ink/40"
              style={{ background: colorHex(color) }}
            />
            <span>
              {color}
              {!isFree ? (
                <span className="text-sm text-muted">, зайнято</span>
              ) : (
                dailyPrice > 0 && <span className="text-sm text-muted">, +{formatPrice(dailyPrice)}</span>
              )}
              {reason && color !== value && <span className="text-sm text-accent">, не пасує</span>}
            </span>
          </button>
        ))}
        {part.options.length === 0 && <p className="text-muted">Немає у вашому розмірі</p>}
      </div>
      {conflict && <p className="mt-2 text-sm text-accent">{conflict}</p>}
    </fieldset>
  );
}
