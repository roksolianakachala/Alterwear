import { numberFrom } from '@alterwear/shared';
import { useState } from 'react';
import { Field } from './field';

type Props = {
  label: string;
  name?: string;
  hint?: string;
  error?: string;
  value: number | undefined;
  /** undefined: поле порожнє, NaN: ввели не число. */
  onChange: (value: number | undefined) => void;
};

/** Літери лишаються в полі, щоб людина бачила, що саме треба виправити. */
export function NumberField({ value, onChange, ...props }: Props) {
  const [text, setText] = useState(value === undefined || Number.isNaN(value) ? '' : String(value));
  return (
    <Field
      {...props}
      inputMode="numeric"
      autoComplete="off"
      maxLength={12}
      value={text}
      onChange={(event) => {
        setText(event.target.value);
        onChange(numberFrom(event.target.value));
      }}
    />
  );
}
