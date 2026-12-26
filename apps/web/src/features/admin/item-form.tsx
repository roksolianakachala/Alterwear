import { ageOf, itemInputSchema, newItemSchema, ONE_SIZE, SIZES, type InventoryItem } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { referencesOptions, useAdminChange } from '@/entities/admin/admin-queries';
import { fieldErrors } from '@/shared/lib/zod-errors';
import { Button } from '@/shared/ui/button';
import { Field, inputClass } from '@/shared/ui/field';
import { MoneyField } from '@/shared/ui/money-field';

/** Без item форма додає нову річ. */
export function ItemForm({ item, onClose }: { item?: InventoryItem; onClose: () => void }) {
  const references = useQuery({ ...referencesOptions, enabled: !item });
  const [values, setValues] = useState({
    componentTypeId: 0,
    code: '',
    name: item?.name ?? '',
    color: item?.color ?? '',
    size: item?.size ?? '',
    dailyPrice: item?.dailyPrice ?? NaN,
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const save = useAdminChange(onClose);
  const set = (changes: Partial<typeof values>) => setValues({ ...values, ...changes });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = (item ? itemInputSchema : newItemSchema).safeParse({
      ...values,
      componentTypeId: values.componentTypeId || undefined,
    });
    setErrors(fieldErrors(parsed.error));
    if (parsed.success)
      save.mutate({ path: item ? `/items/${item.id}` : '/items', method: item ? 'PUT' : 'POST', body: parsed.data });
  };
  const selectError = (name: string) => errors[name] && <span className="mt-1.5 block text-sm text-accent">{errors[name]}</span>;

  return (
    <form onSubmit={submit} noValidate className="mb-4 grid gap-4 rounded-2xl bg-ground p-5 sm:grid-cols-2">
      {!item && (
        <>
          <label>
            <span className="mb-1.5 block text-sm font-semibold">Вид речі</span>
            <select
              className={inputClass}
              value={values.componentTypeId}
              onChange={(event) => {
                const component = references.data?.components.find(({ id }) => id === Number(event.target.value));
                set({ componentTypeId: component?.id ?? 0, name: values.name || (component?.name ?? '') });
              }}
            >
              <option value={0}>Виберіть</option>
              {references.data?.components.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            {selectError('componentTypeId')}
          </label>
          <Field
            label="Код на бирці"
            placeholder="Наприклад, D-010"
            error={errors.code}
            value={values.code}
            onChange={(event) => set({ code: event.target.value })}
          />
        </>
      )}
      <Field label="Назва" error={errors.name} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      <Field label="Колір" error={errors.color} value={values.color} onChange={(event) => set({ color: event.target.value })} />
      <label>
        <span className="mb-1.5 block text-sm font-semibold">Розмір</span>
        <select className={inputClass} value={values.size} onChange={(event) => set({ size: event.target.value })}>
          <option value="">Виберіть</option>
          {SIZES.map((size) => (
            <option key={size} value={size}>
              {ageOf(size) ? `${size}, ${ageOf(size)}` : size}
            </option>
          ))}
          <option value={ONE_SIZE}>Без розміру</option>
        </select>
        {selectError('size')}
      </label>
      <MoneyField
        label="Ціна за добу, грн"
        error={errors.dailyPrice}
        value={values.dailyPrice}
        onChange={(dailyPrice) => set({ dailyPrice })}
      />
      {save.isError && (
        <p role="alert" className="text-accent sm:col-span-2">
          {save.error.message}
        </p>
      )}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button type="submit" disabled={save.isPending}>
          Зберегти
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Закрити
        </Button>
      </div>
    </form>
  );
}
