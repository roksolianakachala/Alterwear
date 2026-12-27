import { costumeInputSchema, type Audience, type AdminCostume, type CostumeInput, type References } from '@alterwear/shared';
import { useMutation } from '@tanstack/react-query';
import { lazy, Suspense, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAdminChange } from '@/entities/admin/admin-queries';
import { modelOf, usePictureOf } from '@/entities/costume/models';
import { uploadImage } from '@/shared/lib/upload-image';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { Field, inputClass, SelectField, TextArea } from '@/shared/ui/field';
import { MoneyField } from '@/shared/ui/money-field';
import { uploadModel } from './upload-model';

const CostumeModel = lazy(() => import('@/widgets/showroom/costume-model'));

const empty: CostumeInput = {
  title: '',
  audience: 'adult',
  description: '',
  rentalTerms:
    'Мінімальний строк оренди: одна доба. Заставу повертаємо після огляду речей. Прати й чистити костюм не потрібно, це робимо ми.',
  dailyPrice: NaN,
  deposit: NaN,
  isPublished: true,
  themeIds: [],
  components: [],
  images: [],
  modelUrl: null,
};

type Props = { references: References; costume?: AdminCostume };

export function CostumeForm({ references, costume }: Props) {
  const pictureOf = usePictureOf();
  const navigate = useNavigate();
  const [values, setValues] = useState<CostumeInput>(costume ?? empty);
  const check = useFormCheck(costumeInputSchema, values);
  const { errors } = check;
  const save = useAdminChange<{ id: number } | undefined>((created) => {
    if (created) void navigate(`/manager/costumes/${created.id}`, { replace: true });
  });
  const upload = useMutation({
    mutationFn: (files: File[]) => Promise.all(files.map((file) => uploadImage(file))),
    onSuccess: (urls) => setValues((current) => ({ ...current, images: [...current.images, ...urls] })),
  });
  const model = useMutation({
    mutationFn: uploadModel,
    onSuccess: (modelUrl) => setValues((current) => ({ ...current, modelUrl })),
  });
  const set = (changes: Partial<CostumeInput>) => {
    setValues({ ...values, ...changes });
    save.reset();
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    if (body) save.mutate({ path: costume ? `/costumes/${costume.id}` : '/costumes', method: costume ? 'PUT' : 'POST', body });
  };

  const unused = references.components.filter(({ id }) => !values.components.some((item) => item.componentTypeId === id));
  const moveFirst = (url: string) => set({ images: [url, ...values.images.filter((item) => item !== url)] });

  return (
    <form onSubmit={submit} onBlur={check.onBlur} noValidate className="mt-3 space-y-8">
      <h1 className="text-5xl">{costume ? values.title || 'Костюм' : 'Новий костюм'}</h1>
      <div className="space-y-5">
        <Field
          label="Назва"
          name="title"
          error={errors.title}
          value={values.title}
          onChange={(event) => set({ title: event.target.value })}
        />
        <SelectField label="Для кого" value={values.audience} onChange={(audience) => set({ audience: audience as Audience })}>
          <option value="adult">Для дорослого</option>
          <option value="child">Для дитини</option>
        </SelectField>
        <TextArea
          label="Опис"
          rows={4}
          name="description"
          error={errors.description}
          value={values.description}
          onChange={(description) => set({ description })}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <MoneyField
            label="Ціна за добу, грн"
            hint="Базова. Дорожчі варіанти речей додають різницю самі."
            name="dailyPrice"
            error={errors.dailyPrice}
            value={values.dailyPrice}
            onChange={(dailyPrice) => set({ dailyPrice })}
          />
          <MoneyField
            label="Застава, грн"
            name="deposit"
            error={errors.deposit}
            value={values.deposit}
            onChange={(deposit) => set({ deposit })}
          />
        </div>
        <TextArea
          label="Умови прокату"
          rows={3}
          name="rentalTerms"
          error={errors.rentalTerms}
          value={values.rentalTerms}
          onChange={(rentalTerms) => set({ rentalTerms })}
        />
      </div>

      <Section title="Фото" error={errors.images ?? upload.error?.message}>
        <ul className="flex flex-wrap gap-4">
          {values.images.map((url, index) => (
            <li key={url} className="w-32">
              <img src={pictureOf(url)} alt="" className="stage aspect-5/6 w-full rounded-xl object-cover" />
              {index === 0 ? (
                <p className="flex min-h-11 items-center text-sm text-muted">Головне</p>
              ) : (
                <SmallButton onClick={() => moveFirst(url)}>Зробити головним</SmallButton>
              )}
              <SmallButton onClick={() => set({ images: values.images.filter((item) => item !== url) })}>Прибрати</SmallButton>
            </li>
          ))}
        </ul>
        <label className="mt-2 ticket ticket-secondary inline-flex min-h-11 cursor-pointer items-center px-6 font-semibold has-focus-visible:outline-2">
          {upload.isPending ? 'Завантажуємо…' : 'Додати фото'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            disabled={upload.isPending}
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = '';
              if (files.length > 0) upload.mutate(files);
            }}
          />
        </label>
      </Section>

      <Section title="3D-модель" error={errors.modelUrl ?? model.error?.message}>
        <p className="mb-3 text-muted">
          {values.modelUrl
            ? 'Модель додано. На сторінці костюма її можна крутити й наближати.'
            : values.images.some(modelOf)
              ? 'Костюм уже має готову модель. Завантажений файл її замінить.'
              : 'Файл GLB до 10 МБ. Зріст і положення на подіумі підберемо самі.'}
        </p>
        {values.modelUrl && (
          <div className="mb-4 max-w-sm">
            <Suspense fallback={<div className="aspect-5/6 rounded-3xl bg-ground" />}>
              <CostumeModel key={values.modelUrl} source={values.modelUrl} audience={values.audience}>
                <div className="aspect-5/6 rounded-3xl bg-ground" />
              </CostumeModel>
            </Suspense>
            <SmallButton onClick={() => set({ modelUrl: null })}>Прибрати модель</SmallButton>
          </div>
        )}
        <label className="ticket ticket-secondary inline-flex min-h-11 cursor-pointer items-center px-6 font-semibold has-focus-visible:outline-2">
          {model.isPending ? 'Завантажуємо…' : values.modelUrl ? 'Замінити модель' : 'Додати модель'}
          <input
            type="file"
            accept=".glb,model/gltf-binary"
            className="sr-only"
            disabled={model.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) model.mutate(file);
            }}
          />
        </label>
      </Section>

      <Section title="Тематики">
        <div className="flex flex-wrap gap-2">
          {references.themes.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-pressed={values.themeIds.includes(id)}
              onClick={() =>
                set({
                  themeIds: values.themeIds.includes(id)
                    ? values.themeIds.filter((item) => item !== id)
                    : [...values.themeIds, id],
                })
              }
              className="min-h-11 chip px-4"
            >
              {name}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Комплектація" error={errors.components}>
        <ul className="divide-y divide-line border-y border-line empty:hidden">
          {values.components.map(({ componentTypeId, isRequired }) => {
            const component = references.components.find(({ id }) => id === componentTypeId);
            return (
              <li key={componentTypeId} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-3">
                <span className="min-w-40 flex-1">
                  <span className="font-semibold">{component?.name}</span>
                  {component?.itemCount === 0 && <span className="block text-sm text-accent">На складі немає жодної</span>}
                </span>
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    className="size-5 accent-accent"
                    checked={!isRequired}
                    onChange={(event) =>
                      set({
                        components: values.components.map((item) =>
                          item.componentTypeId === componentTypeId ? { ...item, isRequired: !event.target.checked } : item,
                        ),
                      })
                    }
                  />
                  за бажанням
                </label>
                <SmallButton
                  onClick={() =>
                    set({ components: values.components.filter((item) => item.componentTypeId !== componentTypeId) })
                  }
                >
                  Прибрати
                </SmallButton>
              </li>
            );
          })}
        </ul>
        <select
          aria-label="Додати річ до комплекту"
          className={`${inputClass} mt-3`}
          value=""
          onChange={(event) =>
            set({ components: [...values.components, { componentTypeId: Number(event.target.value), isRequired: true }] })
          }
        >
          <option value="">Додати річ до комплекту…</option>
          {unused.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <p className="mt-2 text-sm text-muted">
          Потрібної речі немає в списку? Додайте її в{' '}
          <Link to="/manager/references" className="underline">
            довідниках
          </Link>
          .
        </p>
      </Section>

      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-accent"
          checked={values.isPublished}
          onChange={(event) => set({ isPublished: event.target.checked })}
        />
        Показувати в каталозі
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={save.isPending || upload.isPending || model.isPending}>
          {costume ? 'Зберегти зміни' : 'Створити костюм'}
        </Button>
        <p role="status" className={save.isError || check.hasErrors ? 'text-accent' : 'text-muted'}>
          {save.error?.message ?? (check.hasErrors ? 'Перевірте позначені поля' : save.isSuccess ? 'Збережено' : '')}
        </p>
      </div>
    </form>
  );
}

function SmallButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="min-h-11 text-left text-sm font-semibold text-accent hover:underline" onClick={onClick}>
      {children}
    </button>
  );
}

function Section({ title, error, children }: { title: string; error?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-3xl">{title}</h2>
      {children}
      {error && (
        <p role="alert" className="mt-2 text-sm text-accent">
          {error}
        </p>
      )}
    </section>
  );
}
