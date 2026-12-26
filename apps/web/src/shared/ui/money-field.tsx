import { NumberField } from './number-field';

type Props = {
  label: string;
  name?: string;
  hint?: string;
  error?: string;
  value: number;
  onChange: (kopecks: number) => void;
};

/** Людина вводить гривні, а зберігаємо копійки. */
export const MoneyField = ({ value, onChange, ...props }: Props) => (
  <NumberField
    {...props}
    value={value / 100}
    onChange={(hryvnias) => onChange(hryvnias === undefined ? NaN : Math.round(hryvnias * 100))}
  />
);
