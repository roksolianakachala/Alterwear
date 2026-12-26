import { zodResolver } from '@hookform/resolvers/zod';
import {
  ageOf,
  kyivDate,
  matchingRequestSchema,
  sizesFor,
  type Audience,
  type MatchingRequest,
  type Measurements,
  type Theme,
} from '@alterwear/shared';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import type { SavedMeasurements } from '@/entities/session/measurements';
import { AudienceChoice } from '@/shared/ui/audience-choice';
import { Button } from '@/shared/ui/button';
import { Field, inputClass } from '@/shared/ui/field';

const measurementFields = [
  { name: 'height', label: 'Зріст, см' },
  { name: 'chest', label: 'Груди, см' },
  { name: 'waist', label: 'Талія, см' },
  { name: 'hips', label: 'Стегна, см' },
] as const;

/** Найходовіший розмір, з якого починає список. */
const USUAL = { adult: 'M', child: '116-122' } as const;

const emptyMeasurements = { height: NaN, chest: NaN, waist: NaN, hips: NaN } satisfies Measurements;

const labelClass = 'mb-1.5 block text-sm font-semibold';
const checkboxClass = 'flex min-h-11 cursor-pointer items-center gap-3';

type FormValues = z.input<typeof matchingRequestSchema>;
type Props = {
  /** Попередній запит: форма відновлюється після входу або кнопки «Назад». */
  initial: MatchingRequest | null;
  savedMeasurements: SavedMeasurements;
  themes: Theme[];
  colors: string[];
  isPending: boolean;
  onSubmit: (request: MatchingRequest) => void;
};

/** Порожнє поле означає «не важливо», а не нуль. */
const optionalText = { setValueAs: (value: string) => value || undefined };
const optionalNumber = { setValueAs: (value: string | number | undefined) => (value ? Number(value) : undefined) };

export function MatchingForm({ initial, savedMeasurements, themes, colors, isPending, onSubmit }: Props) {
  const { register, handleSubmit, formState, control, setValue, getValues } = useForm<FormValues, unknown, MatchingRequest>({
    resolver: zodResolver(matchingRequestSchema),
    // Поля вибраного способу (мірки або розмір) зникають разом зі своїми значеннями.
    shouldUnregister: true,
    defaultValues: {
      audience: 'adult',
      from: '',
      to: '',
      strictBudget: true,
      withExtras: true,
      ...(initial
        ? { ...initial, budget: initial.budget && initial.budget / 100 }
        : savedMeasurements.adult
          ? { measurements: savedMeasurements.adult }
          : { size: USUAL.adult }),
    },
  });
  const [from, measurements, chosen] = useWatch({ control, name: ['from', 'measurements', 'audience'] });
  const audience: Audience = chosen ?? 'adult';
  const byMeasurements = measurements !== undefined;
  const { errors } = formState;

  const switchTo = (useMeasurements: boolean, forWhom = audience) => {
    if (useMeasurements) {
      setValue('size', undefined);
      setValue('measurements', savedMeasurements[forWhom] ?? emptyMeasurements);
    } else {
      setValue('measurements', undefined);
      setValue('size', USUAL[forWhom]);
    }
  };
  // Мірки й сітка в дитини інші, тому посадку починаємо спочатку.
  const setAudience = (next: Audience) => {
    setValue('audience', next);
    switchTo(byMeasurements, next);
  };

  // Клієнт вводить гривні, а сервер рахує в копійках.
  const submit = (values: MatchingRequest) => onSubmit({ ...values, budget: values.budget && values.budget * 100 });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-6">
      <input type="hidden" {...register('audience')} />
      <AudienceChoice value={audience} onChange={setAudience} />

      <fieldset>
        <legend className="mb-2 font-semibold">Коли потрібен костюм</legend>
        <div className="grid gap-3 min-[22.5rem]:grid-cols-2">
          <Field
            label="Видача"
            type="date"
            min={kyivDate()}
            error={errors.from?.message}
            {...register('from', {
              onChange: (event) => {
                const start = event.target.value as string;
                if (start && getValues('to') < start) setValue('to', start);
              },
            })}
          />
          <Field label="Повернення" type="date" min={from || kyivDate()} error={errors.to?.message} {...register('to')} />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">Посадка</legend>
        <div className="mb-4 grid grid-cols-2 rounded-full bg-line p-1">
          {[true, false].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={byMeasurements === value}
              onClick={() => byMeasurements !== value && switchTo(value)}
              className="min-h-10 rounded-full font-semibold transition aria-pressed:bg-surface"
            >
              {value ? 'За мірками' : 'За розміром'}
            </button>
          ))}
        </div>
        {byMeasurements ? (
          <div className="grid grid-cols-2 gap-3">
            {measurementFields.map(({ name, label }) => (
              <Field
                key={name}
                label={label}
                type="number"
                inputMode="numeric"
                error={errors.measurements?.[name]?.message}
                {...register(`measurements.${name}`, { valueAsNumber: true })}
              />
            ))}
          </div>
        ) : (
          <label>
            <span className={labelClass}>Розмір</span>
            <select className={inputClass} key={audience} {...register('size')}>
              {sizesFor(audience).map((size) => (
                <option key={size} value={size}>
                  {ageOf(size) ? `${size}, ${ageOf(size)}` : size}
                </option>
              ))}
            </select>
          </label>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">Побажання</legend>
        <div className="grid gap-4">
          <label>
            <span className={labelClass}>Тематика</span>
            <select className={inputClass} {...register('theme', optionalText)}>
              <option value="">Будь-яка</option>
              {themes.map((theme) => (
                <option key={theme.slug} value={theme.slug}>
                  {theme.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={labelClass}>Колір</span>
            <select className={inputClass} {...register('color', optionalText)}>
              <option value="">Будь-який</option>
              {colors.map((color) => (
                <option key={color}>{color}</option>
              ))}
            </select>
          </label>
          <Field
            label="Бюджет, грн"
            hint="За весь строк, без застави. Можна не вказувати."
            type="number"
            inputMode="numeric"
            min={1}
            error={errors.budget?.message}
            {...register('budget', optionalNumber)}
          />
        </div>
        <div className="mt-3">
          <label className={checkboxClass}>
            <input type="checkbox" className="size-5 accent-accent" {...register('strictBudget')} />
            Не показувати дорожчих за бюджет
          </label>
          <label className={checkboxClass}>
            <input type="checkbox" className="size-5 accent-accent" {...register('withExtras')} />
            Додавати маски й інші деталі
          </label>
        </div>
      </fieldset>

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? 'Підбираємо…' : 'Підібрати образ'}
      </Button>
    </form>
  );
}
