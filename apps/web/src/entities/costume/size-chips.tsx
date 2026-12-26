import { ageOf, type Size } from '@alterwear/shared';

type Props = { sizes: readonly Size[]; value: string | undefined; onPick: (size: Size) => void };

/** Кнопки розмірів. Під дитячим розміром стоїть вік, на який він розрахований. */
export const SizeChips = ({ sizes, value, onPick }: Props) => (
  <div className="flex flex-wrap gap-2">
    {sizes.map((size) => {
      const age = ageOf(size);
      return (
        <button
          key={size}
          type="button"
          aria-pressed={size === value}
          onClick={() => onPick(size)}
          className={age ? 'chip min-h-12 px-4 py-1 leading-tight' : 'chip size-11'}
        >
          {size}
          {age && <span className="block text-xs font-normal">{age}</span>}
        </button>
      );
    })}
  </div>
);
