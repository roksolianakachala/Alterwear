import { ageOf, itemInputSchema, newItemSchema, ONE_SIZE, SIZES, type InventoryItem } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { referencesOptions, useAdminChange } from '@/entities/admin/admin-queries';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { Field, SelectField } from '@/shared/ui/field';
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
    deposit: item?.deposit ?? NaN,
  });
  const check = useFormCheck(item ? itemInputSchema : newItemSchema, {
    ...values,
    componentTypeId: values.componentTypeId || undefined,
  });
  const { errors } = check;
  const save = useAdminChange(onClose);
  const set = (changes: Partial<typeof values>) => setValues({ ...values, ...changes });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const body = check.submit(event);
    if (body) save.mutate({ path: item ? `/items/${item.id}` : '/items', method: item ? 'PUT' : 'POST', body });
  };

  return (
    <form onSubmit={submit} onBlur={check.onBlur} noValidate className="mb-4 grid gap-4 rounded-2xl bg-ground p-5 sm:grid-cols-2">
      {!item && (
        <>
          <SelectField
            label="Вид речі"
            name="componentTypeId"
            error={errors.componentTypeId}
            value={String(values.componentTypeId)}
            onChange={(chosen) => {
              const component = references.data?.components.find(({ id }) => id === Number(chosen));
              set({ componentTypeId: component?.id ?? 0, name: values.name || (component?.name ?? '') });
            }}
          >
            <option value={0}>Виберіть</option>
            {references.data?.components.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </SelectField>
          <Field
            label="Код на бирці"
            placeholder="Наприклад, D-010"
            name="code"
            maxLength={20}
            error={errors.code}
            value={values.code}
            onChange={(event) => set({ code: event.target.value })}
          />
        </>
      )}
      <Field
        label="Назва"
        name="name"
        error={errors.name}
        value={values.name}
        onChange={(event) => set({ name: event.target.value })}
      />
      <Field
        label="Колір"
        name="color"
        error={errors.color}
        value={values.color}
        onChange={(event) => set({ color: event.target.value })}
      />
      <SelectField label="Розмір" name="size" error={errors.size} value={values.size} onChange={(size) => set({ size })}>
        <option value="">Виберіть</option>
        {SIZES.map((size) => (
          <option key={size} value={size}>
            {ageOf(size) ? `${size}, ${ageOf(size)}` : size}
          </option>
        ))}
        <option value={ONE_SIZE}>Без розміру</option>
      </SelectField>
      <MoneyField
        label="Ціна за добу, грн"
        name="dailyPrice"
        error={errors.dailyPrice}
        value={values.dailyPrice}
        onChange={(dailyPrice) => set({ dailyPrice })}
      />
      <MoneyField
        label="Застава за річ, грн"
        hint="Діє у власних образах. Готовий костюм має свою."
        name="deposit"
        error={errors.deposit}
        value={values.deposit}
        onChange={(deposit) => set({ deposit })}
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
