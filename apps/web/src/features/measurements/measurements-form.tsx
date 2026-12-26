import { zodResolver } from '@hookform/resolvers/zod';
import { measurementsSchemaFor, numberFrom, type Audience, type Measurements } from '@alterwear/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { measurementsPath, type MeasurementsResponse } from '@/entities/session/measurements';
import { api } from '@/shared/api/http';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';

const fields = [
  { name: 'height', label: 'Зріст, см', hint: 'Без взуття, від підлоги до маківки' },
  { name: 'chest', label: 'Груди, см', hint: 'По найширшій частині' },
  { name: 'waist', label: 'Талія, см', hint: 'По найвужчій частині, стрічку не затягуйте' },
  { name: 'hips', label: 'Стегна, см', hint: 'По найширшій частині' },
] as const;

type Props = { audience: Audience; initial: Measurements | null; queryKey: readonly unknown[] };

export function MeasurementsForm({ audience, initial, queryKey }: Props) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState, reset } = useForm<Measurements>({
    resolver: zodResolver(measurementsSchemaFor(audience)),
    defaultValues: initial ?? undefined,
    mode: 'onTouched',
  });
  const save = useMutation({
    mutationFn: (body: Measurements) => api<MeasurementsResponse>(measurementsPath(audience), { method: 'PUT', body }),
    onSuccess: (saved) => queryClient.setQueryData(queryKey, saved),
  });

  const remove = useMutation({
    mutationFn: () => api<void>(measurementsPath(audience), { method: 'DELETE' }),
    onSuccess: () => {
      reset({ height: undefined, chest: undefined, waist: undefined, hips: undefined });
      save.reset();
      queryClient.setQueryData(queryKey, { measurements: null });
    },
  });
  const error = save.error ?? remove.error;

  return (
    <form onSubmit={handleSubmit((values) => save.mutate(values))} noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map(({ name, label, hint }) => (
          <Field
            key={name}
            label={label}
            hint={hint}
            inputMode="numeric"
            autoComplete="off"
            error={formState.errors[name]?.message}
            {...register(name, { setValueAs: (text) => numberFrom(String(text ?? '')) })}
          />
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={save.isPending}>
          Зберегти мірки
        </Button>
        {initial && (
          <Button variant="secondary" disabled={remove.isPending} onClick={() => remove.mutate()}>
            Видалити мірки
          </Button>
        )}
        <p role="status" className={error ? 'text-accent' : 'text-muted'}>
          {error ? error.message : save.isSuccess ? 'Мірки збережено' : ''}
        </p>
      </div>
    </form>
  );
}
