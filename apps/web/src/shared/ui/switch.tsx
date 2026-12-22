type Props<T extends string> = { options: Record<T, string>; value: T; onChange: (value: T) => void };

/** Перемикач між кількома станами списку. */
export function Switch<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <div className="flex flex-wrap gap-2">
      {(Object.keys(options) as T[]).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className="min-h-11 rounded-full border border-line bg-surface px-5 font-semibold transition hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ground"
        >
          {options[option]}
        </button>
      ))}
    </div>
  );
}
