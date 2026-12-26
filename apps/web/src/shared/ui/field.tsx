import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

export const inputClass =
  'min-h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-base transition hover:border-muted focus:border-accent focus:shadow-[0_0_0_4px_--alpha(var(--color-accent)/16%)] focus:outline-none aria-invalid:border-accent';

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
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-accent' : 'text-muted'}`}>
          {note}
        </p>
      )}
    </div>
  );
}

type TextAreaProps = {
  label: string;
  hint?: string;
  rows: number;
  maxLength?: number;
  error?: string;
  value: string;
  onChange: (value: string) => void;
};

export function TextArea({ label, hint, error, onChange, ...props }: TextAreaProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        className={`${inputClass} py-2.5`}
        aria-invalid={Boolean(error)}
        aria-describedby={note ? `${id}-note` : undefined}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-accent' : 'text-muted'}`}>
          {note}
        </p>
      )}
    </div>
  );
}

type SelectFieldProps = { label: string; value: string; onChange: (value: string) => void; children: ReactNode };

export const SelectField = ({ label, value, onChange, children }: SelectFieldProps) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-semibold">{label}</span>
    <select className={inputClass} value={value} onChange={(event) => onChange(event.target.value)}>
      {children}
    </select>
  </label>
);
