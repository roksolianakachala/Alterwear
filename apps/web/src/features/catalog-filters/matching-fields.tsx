import { measurementIssues, numberFrom, type Audience, type Measurements } from '@alterwear/shared';
import { useState } from 'react';
import { Field } from '@/shared/ui/field';

const MEASUREMENTS = [
  { name: 'height', label: 'Зріст, см' },
  { name: 'chest', label: 'Груди, см' },
  { name: 'waist', label: 'Талія, см' },
  { name: 'hips', label: 'Стегна, см' },
] as const;

type Texts = Record<keyof Measurements, string>;
const textsOf = (value: Measurements | null) =>
  Object.fromEntries(MEASUREMENTS.map(({ name }) => [name, value ? String(value[name]) : ''])) as Texts;

type MeasurementsProps = { audience: Audience; value: Measurements | null; onChange: (value: Measurements) => void };

/** Мірки застосовуються, щойно заповнено й перевірено всі чотири. */
export function MeasurementFields({ audience, value, onChange }: MeasurementsProps) {
  const [texts, setTexts] = useState(() => textsOf(value));
  const [touched, setTouched] = useState<string[]>([]);
  const numbers = Object.fromEntries(MEASUREMENTS.map(({ name }) => [name, numberFrom(texts[name])]));
  const issues = measurementIssues(audience, numbers);

  const apply = (name: string) => {
    if (!touched.includes(name)) setTouched([...touched, name]);
    if (issues.length === 0 && MEASUREMENTS.some((field) => numbers[field.name] !== value?.[field.name]))
      onChange(numbers as Measurements);
  };

  return (
    <div className="grid grid-cols-2 gap-3">
      {MEASUREMENTS.map(({ name, label }) => (
        <Field
          key={name}
          label={label}
          inputMode="numeric"
          autoComplete="off"
          value={texts[name]}
          error={touched.includes(name) ? issues.find(({ path }) => path.at(-1) === name)?.message : undefined}
          onChange={(event) => setTexts({ ...texts, [name]: event.target.value })}
          onBlur={() => apply(name)}
          onKeyDown={(event) => event.key === 'Enter' && apply(name)}
        />
      ))}
    </div>
  );
}

type BudgetProps = { value: number | undefined; error: string | undefined; onChange: (value: string) => void };

/** Бюджет у гривнях, а в адресі й на сервері копійки. Невдале значення лишаємо, щоб показати, що не так. */
export function BudgetField({ value, error, onChange }: BudgetProps) {
  const [text, setText] = useState(value === undefined || Number.isNaN(value) ? '' : String(value / 100));
  const typed = numberFrom(text);
  const isNotNumber = Number.isNaN(typed);
  const apply = () => {
    if (isNotNumber) return;
    const next = typed === undefined ? undefined : Math.round(typed * 100);
    if (next !== value) onChange(next === undefined ? '' : String(next));
  };
  return (
    <Field
      label="Бюджет, грн"
      hint="За весь строк, без застави. Можна не вказувати."
      inputMode="numeric"
      autoComplete="off"
      maxLength={12}
      value={text}
      error={isNotNumber ? 'Бюджет: вкажіть суму цифрами' : error}
      onChange={(event) => setText(event.target.value)}
      onBlur={apply}
      onKeyDown={(event) => event.key === 'Enter' && apply()}
    />
  );
}
