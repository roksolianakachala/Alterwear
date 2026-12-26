import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

export const inputClass =
  'plaque min-h-11 w-full px-3.5 text-base hover:[--edge:var(--color-accent)] focus:[--edge:var(--color-accent)] focus:outline-2 focus:-outline-offset-5 focus:outline-accent/60 aria-invalid:[--edge:var(--color-accent)]';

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
        <p
          id={`${id}-note`}
          role={error ? 'alert' : undefined}
          className={`mt-1.5 text-sm ${error ? 'text-accent' : 'text-muted'}`}
        >
          {note}
        </p>
      )}
    </div>
  );
}

type TextAreaProps = {
  name?: string;
  label: string;
  hint?: string;
  rows: number;
  placeholder?: string;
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
        <p
          id={`${id}-note`}
          role={error ? 'alert' : undefined}
          className={`mt-1.5 text-sm ${error ? 'text-accent' : 'text-muted'}`}
        >
          {note}
        </p>
      )}
    </div>
  );
}

type SelectFieldProps = {
  label: string;
  name?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
};

export const SelectField = ({ label, name, error, value, onChange, children }: SelectFieldProps) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-semibold">{label}</span>
    <select
      className={inputClass}
      name={name}
      aria-invalid={Boolean(error)}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {children}
    </select>
    {error && (
      <span role="alert" className="mt-1.5 block text-sm text-accent">
        {error}
      </span>
    )}
  </label>
);
