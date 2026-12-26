import {
  addDays,
  discountPercentFor,
  garmentsFor,
  kyivDate,
  MAX_TAILORING_PHOTOS,
  rentalDays,
  tailoringPrice,
  tailoringRequestSchema,
  type Audience,
  type Measurements,
  type TailoringOrder,
  type TailoringRequest,
  type TailoringTerms,
  type Theme,
} from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { SizeTable } from '@/entities/costume/size-table';
import type { SavedMeasurements } from '@/entities/session/measurements';
import { useRules } from '@/entities/rules/rules';
import { useSession } from '@/entities/session/session';
import { PaymentPlan } from '@/entities/tailoring/payment-plan';
import { api } from '@/shared/api/http';
import { formatDate, formatPrice, plural } from '@/shared/lib/format';
import { fieldErrors } from '@/shared/lib/zod-errors';
import { AudienceChoice } from '@/shared/ui/audience-choice';
import { Button } from '@/shared/ui/button';
import { Field, SelectField, TextArea } from '@/shared/ui/field';
import { PartsField } from './parts-field';
import { PhotoLook } from './photo-look';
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
  audience: 'adult',
  title: '',
  description: '',
  wishes: '',
  themeSlug: null,
  parts: [{ garment: 'dress', style: 'full', fabric: 'satin', color: 'синій' }],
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

type Props = { themes: Theme[]; terms: TailoringTerms; savedMeasurements: SavedMeasurements };

export function TailoringForm({ themes, terms, savedMeasurements }: Props) {
  const { status } = useSession();
  const rules = useRules();
  const navigate = useNavigate();
  const [values, setValues] = useState<Draft>(() => {
    const draft = readDraft() ?? empty;
    return { ...draft, measurements: { ...savedMeasurements[draft.audience], ...draft.measurements } };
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

  const setAudience = (audience: Audience) => {
    setErrors({});
    set({
      audience,
      // Мірки в дитини свої, а корсетів дітям не шиємо.
      measurements: { ...savedMeasurements[audience] },
      parts: values.parts.filter(({ garment }) => garmentsFor(audience).includes(garment)),
    });
  };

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

  const price = tailoringPrice(values.parts, rules, values.audience);
  const days = values.from && values.to >= values.from ? rentalDays(values.from, values.to) : 0;
  const discount = discountPercentFor(days, terms.discounts);
  const rent = price.dailyPrice * days - Math.round((price.dailyPrice * days * discount) / 100);
  const isTight = values.from !== '' && values.from < terms.earliestDate;
  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-10">
        <Section title="Який це образ">
          <AudienceChoice value={values.audience} onChange={setAudience} />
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
          <SelectField label="Тематика" value={values.themeSlug ?? ''} onChange={(slug) => set({ themeSlug: slug || null })}>
            <option value="">Не вибрано</option>
            {themes.map(({ slug, name }) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </SelectField>
        </Section>

        <Section title="Одягніть манекен">
          {terms.canReadPhoto && (
            <PhotoLook
              isSignedIn={status === 'signed-in'}
              parts={values.parts}
              onChange={(parts) => set({ parts: parts.filter(({ garment }) => garmentsFor(values.audience).includes(garment)) })}
            />
          )}
          <PartsField audience={values.audience} parts={values.parts} error={errors.parts} onChange={(parts) => set({ parts })} />
        </Section>

        <Section title={values.audience === 'child' ? 'Мірки дитини' : 'Ваші мірки'}>
          {values.audience === 'child' && (
            <>
              <p className="text-muted">Для дітей до 15 років включно. Ім’я та вік дитини не потрібні.</p>
              <details>
                <summary className="min-h-11 cursor-pointer py-2 font-semibold">Таблиця розмірів</summary>
                <SizeTable audience="child" />
              </details>
            </>
          )}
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

      <aside className="panel p-5 sm:p-7 lg:sticky lg:top-6">
        <h2 className="text-3xl">Приблизна ціна</h2>
        <div className="mt-4" aria-live="polite">
          {days > 0 ? (
            <>
              <PaymentPlan sewingFee={price.sewingFee} rent={rent} deposit={price.deposit} />
              <p className="mt-3 text-sm text-muted">
                {`Оренда, ${plural(days, 'доба', 'доби', 'діб')}${discount > 0 ? `, знижка ${discount}%` : ''}`}
              </p>
            </>
          ) : (
            <>
              <dl className="space-y-2">
                <Row label="Передоплата за пошиття" value={formatPrice(price.sewingFee)} />
                <Row label="Оренда за добу" value={formatPrice(price.dailyPrice)} />
                <Row label="Застава, повертається після огляду" value={formatPrice(price.deposit)} />
              </dl>
              <p className="mt-3 text-sm">Виберіть дати, і ми порахуємо, скільки сплатити при отриманні.</p>
            </>
          )}
        </div>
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
