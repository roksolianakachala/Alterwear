import { ageOf, colorHex, itemSize, ONE_SIZE, SLOT_NAMES, SLOTS, type MixCheck, type MixPart } from '@alterwear/shared';
import { formatPrice } from '@/shared/lib/format';
import { inputClass } from '@/shared/ui/field';
import { fit, type Chosen } from './use-mix';

type Props = {
  chosen: Chosen[];
  /** Стан на вибрані дати. Порожньо, поки дат немає. */
  check: MixCheck | undefined;
  onChange: (part: MixPart) => void;
  onDrop: (componentId: number) => void;
};

/** Речі образу зверху вниз: колір, розмір, ціна за добу й застава кожної окремо. */
export function MixItems({ chosen, check, onChange, onDrop }: Props) {
  const sorted = [...chosen].sort((a, b) => SLOT_NAMES.indexOf(a.item.slot) - SLOT_NAMES.indexOf(b.item.slot));
  return (
    <ul className="divide-y divide-line border-y border-line">
      {sorted.map((entry) => (
        <MixItem
          key={entry.part.componentId}
          entry={entry}
          status={check?.parts.find(({ componentId }) => componentId === entry.part.componentId)}
          onChange={onChange}
          onDrop={onDrop}
        />
      ))}
    </ul>
  );
}

type ItemProps = Pick<Props, 'onChange' | 'onDrop'> & { entry: Chosen; status: MixCheck['parts'][number] | undefined };

function MixItem({ entry: { part, item, dailyPrice, deposit }, status, onChange, onDrop }: ItemProps) {
  const colors = [...new Set(item.options.map(({ color }) => color))];
  const sizes = itemSize.options.filter((size) =>
    item.options.some((option) => option.size === size && option.color === part.color),
  );
  const isBusy = status && status.status !== 'free';
  return (
    <li className="py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted">{SLOTS[item.slot]}</p>
          <p className="font-semibold">{item.name}</p>
        </div>
        <p className="shrink-0 text-right">
          <span className="font-semibold">{formatPrice(dailyPrice)}</span> <span className="text-muted">за добу</span>
          <span className="block text-sm text-muted">застава {formatPrice(deposit)}</span>
        </p>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            aria-pressed={color === part.color}
            disabled={colors.length === 1}
            className="chip flex min-h-11 items-center gap-2.5 px-4 font-normal disabled:opacity-100"
            onClick={() => onChange(fit(item, { color, size: part.size }))}
          >
            <span
              aria-hidden="true"
              className="size-5 shrink-0 rounded-full border border-ink/40"
              style={{ background: colorHex(color) }}
            />
            {color}
          </button>
        ))}
        {part.size === ONE_SIZE ? (
          <span className="px-2 text-muted">один розмір на всіх</span>
        ) : (
          <select
            aria-label="Розмір"
            className={`${inputClass} w-auto!`}
            value={part.size}
            onChange={(event) => onChange({ ...part, size: sizes.find((size) => size === event.target.value) ?? part.size })}
          >
            {sizes.map((size) => (
              <option key={size} value={size}>
                {ageOf(size) ? `${size} см, ${ageOf(size)}` : `Розмір ${size}`}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          className="ml-auto min-h-11 font-semibold text-muted hover:text-ink"
          onClick={() => onDrop(part.componentId)}
        >
          Зняти
        </button>
      </div>
      {isBusy && <p className={`mt-2 text-sm ${status.status === 'busy' ? 'text-bad' : 'text-warn'}`}>{status.note}</p>}
    </li>
  );
}
