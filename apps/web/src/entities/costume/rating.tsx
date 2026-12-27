import { locale } from '@/shared/i18n/language';
import { plural } from '@/shared/lib/format';

const STAR = 'M12 2.600l2.900 6 6.600.900-4.800 4.600 1.200 6.500L12 17.500l-5.900 3.100 1.200-6.500L2.500 9.500l6.600-.900Z';

export function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`Оцінка ${value.toLocaleString(locale)} з 5`} className="inline-flex text-accent">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          viewBox="0 0 24 24"
          className="size-5"
          fill={value >= star - 0.25 ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d={STAR} strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}

/** Коротка оцінка для картки. Без відгуків нічого не показує. */
export function RatingLine({ rating, count }: { rating: number | null; count: number }) {
  if (rating === null) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-accent">
        <path d={STAR} />
      </svg>
      <span>
        <span className="sr-only">Оцінка </span>
        {rating.toLocaleString(locale)} <span className="text-muted">({plural(count, 'відгук', 'відгуки', 'відгуків')})</span>
      </span>
    </span>
  );
}

type PickerProps = { value: number; error?: string; onChange: (value: number) => void };

export function StarPicker({ value, error, onChange }: PickerProps) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">Оцінка</legend>
      <div className="-ml-2 flex">
        {[1, 2, 3, 4, 5].map((star) => (
          <label
            key={star}
            className="grid size-11 cursor-pointer place-items-center rounded-full text-accent has-focus-visible:outline-2"
          >
            <input
              type="radio"
              name="rating"
              className="sr-only"
              aria-invalid={Boolean(error)}
              checked={value === star}
              onChange={() => onChange(star)}
            />
            <span className="sr-only">{star} з 5</span>
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-8"
              fill={value >= star ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <path d={STAR} strokeLinejoin="round" />
            </svg>
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </fieldset>
  );
}
