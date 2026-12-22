import { useState } from 'react';
import { Field } from './field';

type Props = { label: string; hint?: string; error?: string; value: number; onChange: (kopecks: number) => void };

/** Людина вводить гривні, а зберігаємо копійки. */
export function MoneyField({ value, onChange, ...props }: Props) {
  const [text, setText] = useState(Number.isNaN(value) ? '' : String(value / 100));
  return (
    <Field
      {...props}
      inputMode="decimal"
      value={text}
      onChange={(event) => {
        const next = event.target.value.replace(',', '.');
        setText(next);
        onChange(next.trim() === '' ? NaN : Math.round(Number(next) * 100));
      }}
    />
  );
}
