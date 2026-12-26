import {
  addDays,
  discountPercentFor,
  FABRIC_NAMES,
  FABRICS,
  GARMENT_NAMES,
  GARMENTS,
  kyivDate,
  MAX_TAILORING_PHOTOS,
  rentalDays,
  TAILORING_COLORS,
  tailoringPrice,
  tailoringRequestSchema,
  type Fabric,
  type Garment,
  type Measurements,
  type TailoringOrder,
  type TailoringPart,
  type TailoringRequest,
  type TailoringTerms,
  type Theme,
} from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useRules } from '@/entities/rules/rules';
import { useSession } from '@/entities/session/session';
import { api } from '@/shared/api/http';
import { colorHex } from '@/shared/lib/color-hex';
import { formatDate, formatPrice, plural } from '@/shared/lib/format';
import { fieldErrors } from '@/shared/lib/zod-errors';
import { Button } from '@/shared/ui/button';
import { Field, inputClass, TextArea } from '@/shared/ui/field';
import { PhotosField } from './photos-field';

const DRAFT = 'tailoring-draft';
const measures = [
  { name: 'height', label: 'Зріст, см' },
  { name: 'chest', label: 'Груди, см' },
  { name: 'waist', label: 'Талія, см' },
  { name: 'hips', label: 'Стегна, см' },
] as const;

type Draft = Omit<TailoringRequest, 'measurements'> & { measurements: Partial<Measurements> };

const empty: Draft = {
  title: '',
  description: '',
  wishes: '',
  themeSlug: null,
  parts: [{ garment: 'dress', fabric: 'cotton', color: 'синій' }],
  measurements: {},
  photos: [],
  from: '',
  to: '',
};

/** Чернетка переживає вхід в акаунт і випадкове оновлення сторінки, але зникає разом із вкладкою. */
function readDraft(): Draft | null {
  try {
    return { ...empty, ...JSON.parse(sessionStorage.getItem(DRAFT) ?? '') };
  } catch {
    return null;
  }
}

type Props = { themes: Theme[]; terms: TailoringTerms; savedMeasurements: Measurements | null };

export function TailoringForm({ themes, terms, savedMeasurements }: Props) {
  const { status } = useSession();
  const rules = useRules();
  const navigate = useNavigate();
  const [values, setValues] = useState<Draft>(() => {
    const draft = readDraft() ?? empty;
    return { ...draft, measurements: { ...savedMeasurements, ...draft.measurements } };
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [hasAgreed, setHasAgreed] = useState(false);
  useEffect(() => sessionStorage.setItem(DRAFT, JSON.stringify(values)), [values]);

  const send = useMutation({
    mutationFn: (body: TailoringRequest) => api<TailoringOrder>('/tailoring/orders', { method: 'POST', body }),
    onSuccess: ({ id }) => {
      sessionStorage.removeItem(DRAFT);
      void navigate(`/orders/${id}`);
    },
  });
  const set = (changes: Partial<Draft>) => {
    setValues((current) => ({ ...current, ...changes }));
    send.reset();
  };
  const setPart = (index: number, changes: Partial<TailoringPart>) =>
    set({ parts: values.parts.map((part, position) => (position === index ? { ...part, ...changes } : part)) });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (status !== 'signed-in') {
      void navigate('/login?next=/tailoring');
      return;
    }
    const parsed = tailoringRequestSchema.safeParse(values);
    const measureErrors = Object.fromEntries(
      (parsed.error?.issues ?? [])
        .filter(({ path }) => path[0] === 'measurements')
        .map(({ path, message }) => [path[1], message]),
    );
    setErrors({ ...fieldErrors(parsed.error), ...measureErrors });
    if (parsed.success) send.mutate(parsed.data);
  };

  const price = tailoringPrice(values.parts, rules);
  const days = values.from && values.to >= values.from ? rentalDays(values.from, values.to) : 0;
  const discount = discountPercentFor(days, terms.discounts);
  const rent = price.dailyPrice * days - Math.round((price.dailyPrice * days * discount) / 100);
  const isTight = values.from !== '' && values.from < terms.earliestDate;
  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-10">
        <Section title="Який це образ">
          <Field
            label="Назва"
            placeholder="Мальвіна"
            maxLength={60}
            error={errors.title}
            value={values.title}
            onChange={(event) => set({ title: event.target.value })}
          />
          <TextArea
            label="Опис"
            hint="Його побачать інші, коли костюм з’явиться в каталозі"
            rows={4}
            maxLength={1000}
            error={errors.description}
            value={values.description}
            onChange={(description) => set({ description })}
          />
          <Select label="Тематика" value={values.themeSlug ?? ''} onChange={(slug) => set({ themeSlug: slug || null })}>
            <option value="">Не вибрано</option>
            {themes.map(({ slug, name }) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </Select>
        </Section>

        <Section title="З чого він складається">
          <ul className="space-y-5">
            {values.parts.map((part, index) => (
              <li key={index} className="rounded-3xl bg-surface p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Select label="Річ" value={part.garment} onChange={(value) => setPart(index, { garment: value as Garment })}>
                    {GARMENT_NAMES.map((name) => (
                      <option key={name} value={name}>
                        {GARMENTS[name].label}
                      </option>
                    ))}
                  </Select>
                  <Select label="Тканина" value={part.fabric} onChange={(value) => setPart(index, { fabric: value as Fabric })}>
                    {FABRIC_NAMES.map((name) => (
                      <option key={name} value={name}>
                        {FABRICS[name].label}
                      </option>
                    ))}
                  </Select>
                </div>
                <fieldset className="mt-4">
                  <legend className="mb-1.5 text-sm font-semibold">Колір: {part.color}</legend>
                  <div className="flex flex-wrap gap-1">
                    {TAILORING_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        title={color}
                        aria-label={color}
                        aria-pressed={part.color === color}
                        onClick={() => setPart(index, { color })}
                        className="grid size-11 place-items-center rounded-full border-2 border-transparent hover:border-line aria-pressed:border-accent"
                      >
                        <span className="size-7 rounded-full border border-ink/40" style={{ background: colorHex(color) }} />
                      </button>
                    ))}
                  </div>
                </fieldset>
                {values.parts.length > 1 && (
                  <button
                    type="button"
                    className="mt-2 min-h-11 font-semibold text-accent hover:underline"
                    onClick={() => set({ parts: values.parts.filter((_, position) => position !== index) })}
                  >
                    Прибрати річ
                  </button>
                )}
              </li>
            ))}
          </ul>
          {errors.parts && <p className="text-sm text-accent">{errors.parts}</p>}
          {values.parts.length < 8 && (
            <Button
              variant="secondary"
              onClick={() => set({ parts: [...values.parts, { garment: 'accessory', fabric: 'cotton', color: 'золотий' }] })}
            >
              Додати річ
            </Button>
          )}
        </Section>

        <Section title="Ваші мірки">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {measures.map(({ name, label }) => (
              <Field
                key={name}
                label={label}
                type="number"
                inputMode="numeric"
                error={errors[name]}
                value={values.measurements[name] ?? ''}
                onChange={(event) =>
                  set({
                    measurements: {
                      ...values.measurements,
                      [name]: event.target.value === '' ? undefined : event.target.valueAsNumber,
                    },
                  })
                }
              />
            ))}
          </div>
        </Section>

        <Section title="Коли потрібен">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Видача"
              type="date"
              min={addDays(kyivDate(), 1)}
              error={errors.from}
              value={values.from}
              onChange={(event) => set({ from: event.target.value })}
            />
            <Field
              label="Повернення"
              type="date"
              min={values.from || addDays(kyivDate(), 1)}
              error={errors.to}
              value={values.to}
              onChange={(event) => set({ to: event.target.value })}
            />
          </div>
          <p className={isTight ? 'rounded-2xl bg-warn/15 p-4' : 'text-muted'} role="status">
            {isTight
              ? `Можемо не встигнути: зараз костюм буде готовий приблизно ${formatDate(terms.earliestDate)}. Заявку можна надіслати, а майстер скаже, чи вийде раніше.`
              : `Якщо замовити сьогодні, костюм буде готовий приблизно ${formatDate(terms.earliestDate)}.`}
          </p>
        </Section>

        <Section title="Для майстра">
          <TextArea
            label="Побажання"
            hint="Це бачите лише ви та працівники прокату"
            rows={3}
            maxLength={1000}
            error={errors.wishes}
            value={values.wishes}
            onChange={(wishes) => set({ wishes })}
          />
          <div>
            <p className="mb-2 text-sm font-semibold">Фото-приклади, до {MAX_TAILORING_PHOTOS}</p>
            {status === 'signed-in' ? (
              <PhotosField
                photos={values.photos}
                max={MAX_TAILORING_PHOTOS}
                path="/tailoring/photos"
                error={errors.photos}
                onChange={(photos) => set({ photos })}
              />
            ) : (
              <p className="text-muted">Додати фото можна після входу. Заповнене збережеться.</p>
            )}
          </div>
        </Section>
      </div>

      <aside className="rounded-3xl bg-surface p-5 sm:p-7 lg:sticky lg:top-6">
        <h2 className="text-3xl">Приблизна ціна</h2>
        <dl className="mt-4 space-y-2" aria-live="polite">
          <Row label="Доплата за пошиття" value={formatPrice(price.sewingFee)} />
          <Row
            label={
              days > 0
                ? `Оренда, ${plural(days, 'доба', 'доби', 'діб')}${discount > 0 ? `, знижка ${discount}%` : ''}`
                : 'Оренда за добу'
            }
            value={formatPrice(days > 0 ? rent : price.dailyPrice)}
          />
          {days > 0 && (
            <div className="flex justify-between gap-4 border-t border-line pt-3 text-xl font-bold">
              <dt>Разом</dt>
              <dd>{formatPrice(price.sewingFee + rent)}</dd>
            </div>
          )}
          <Row label="Застава, повертається після огляду" value={formatPrice(price.deposit)} />
        </dl>
        <p className="mt-4 text-sm text-muted">
          Решту вартості пошиття бере на себе прокат, тому після вашої оренди костюм лишається в нас. Якщо майстер змінить ціну
          або дату, ми спершу запитаємо вас.
        </p>
        <label className="mt-5 flex cursor-pointer items-start gap-3 border-t border-line pt-5">
          <input
            type="checkbox"
            className="mt-1 size-5 shrink-0 accent-accent"
            checked={hasAgreed}
            onChange={(event) => setHasAgreed(event.target.checked)}
          />
          <span>
            Погоджуюся, що костюм з’явиться в каталозі для інших, а доплату за пошиття не повертають, щойно почали шити.
          </span>
        </label>
        <Button type="submit" className="mt-5 w-full" disabled={send.isPending || (status === 'signed-in' && !hasAgreed)}>
          {status === 'signed-in' ? (send.isPending ? 'Надсилаємо…' : 'Надіслати заявку') : 'Увійти й замовити'}
        </Button>
        {(send.isError || hasErrors) && (
          <p role="alert" className="mt-3 text-accent">
            {send.error?.message ?? 'Перевірте позначені поля'}
          </p>
        )}
      </aside>
    </form>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-5">
    <h2 className="text-3xl">{title}</h2>
    {children}
  </section>
);

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-4 text-muted">
    <dt>{label}</dt>
    <dd className="whitespace-nowrap">{value}</dd>
  </div>
);

type SelectProps = { label: string; value: string; onChange: (value: string) => void; children: ReactNode };

const Select = ({ label, value, onChange, children }: SelectProps) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-semibold">{label}</span>
    <select className={inputClass} value={value} onChange={(event) => onChange(event.target.value)}>
      {children}
    </select>
  </label>
);
