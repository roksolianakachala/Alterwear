import { zodResolver } from '@hookform/resolvers/zod';
import { measurementsSchema, type Measurements } from '@alterwear/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import type { MeasurementsResponse } from '@/entities/session/measurements';
import { api } from '@/shared/api/http';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';

const fields = [
  { name: 'height', label: 'Зріст, см', hint: 'Без взуття, від підлоги до маківки' },
  { name: 'chest', label: 'Груди, см', hint: 'По найширшій частині' },
  { name: 'waist', label: 'Талія, см', hint: 'По найвужчій частині, стрічку не затягуйте' },
  { name: 'hips', label: 'Стегна, см', hint: 'По найширшій частині' },
] as const;

export function MeasurementsForm({ initial, queryKey }: { initial: Measurements | null; queryKey: readonly unknown[] }) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState } = useForm<Measurements>({
    resolver: zodResolver(measurementsSchema),
    defaultValues: initial ?? undefined,
  });
  const save = useMutation({
    mutationFn: (body: Measurements) => api<MeasurementsResponse>('/me/measurements', { method: 'PUT', body }),
    onSuccess: (saved) => queryClient.setQueryData(queryKey, saved),
  });

  return (
    <form onSubmit={handleSubmit((values) => save.mutate(values))} noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map(({ name, label, hint }) => (
          <Field
            key={name}
            label={label}
            hint={hint}
            type="number"
            inputMode="numeric"
            error={formState.errors[name]?.message}
            {...register(name, { valueAsNumber: true })}
          />
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={save.isPending}>
          Зберегти мірки
        </Button>
        <p role="status" className={save.isError ? 'text-curtain' : 'text-muted'}>
          {save.isError ? save.error.message : save.isSuccess ? 'Мірки збережено' : ''}
        </p>
      </div>
    </form>
  );
}
