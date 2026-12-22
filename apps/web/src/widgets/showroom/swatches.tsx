type SwatchesProps<Name extends string> = {
  label: string;
  options: Record<Name, { swatch: string }>;
  value: Name;
  onChange: (name: Name) => void;
};

export function Swatches<Name extends string>({ label, options, value, onChange }: SwatchesProps<Name>) {
  return (
    <div role="group" aria-label={`Колір: ${label}`}>
      <p className="text-sm">
        <span className="text-muted">{label}:</span> {value}
      </p>
      <div className="mt-1 -ml-1.5 flex">
        {(Object.keys(options) as Name[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            aria-pressed={name === value}
            onClick={() => onChange(name)}
            className="group grid size-11 place-items-center rounded-full"
          >
            <span
              style={{ background: options[name].swatch }}
              className="size-7 rounded-full border border-ink/40 outline-2 outline-offset-3 outline-transparent transition group-hover:scale-110 group-aria-pressed:outline-accent"
            />
          </button>
        ))}
      </div>
    </div>
  );
}
