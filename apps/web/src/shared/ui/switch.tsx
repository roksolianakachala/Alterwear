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
          className="min-h-11 chip px-5"
        >
          {options[option]}
        </button>
      ))}
    </div>
  );
}
