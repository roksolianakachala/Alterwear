import { useId, type InputHTMLAttributes } from 'react';

export const inputClass =
  'min-h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-base transition hover:border-muted aria-invalid:border-curtain';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string };

export function Field({ label, hint, error, ...props }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        className={inputClass}
        aria-invalid={Boolean(error)}
        aria-describedby={note ? `${id}-note` : undefined}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-curtain' : 'text-muted'}`}>
          {note}
        </p>
      )}
    </div>
  );
}
