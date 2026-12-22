import { profileUpdateSchema, type Profile } from '@alterwear/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '@/shared/api/http';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';

const valuesOf = ({ fullName, phone, wantsEmails }: Profile) => ({ fullName: fullName ?? '', phone: phone ?? '', wantsEmails });

export function ProfileForm({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState(() => valuesOf(profile));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const save = useMutation({
    mutationFn: () => api<Profile>('/me', { method: 'PATCH', body: values }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['me', profile.id], updated);
      setValues(valuesOf(updated));
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const { error } = profileUpdateSchema.safeParse(values);
    setErrors(Object.fromEntries(error?.issues.map((issue) => [issue.path[0], issue.message]) ?? []));
    if (!error) save.mutate();
  };
  const field = (name: 'fullName' | 'phone') => ({
    value: values[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => {
      setValues({ ...values, [name]: event.target.value });
      save.reset();
    },
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="Ім’я" autoComplete="name" {...field('fullName')} />
      <Field label="Телефон" type="tel" autoComplete="tel" hint="Щоб менеджер міг зв’язатися щодо броні" {...field('phone')} />
      <Field label="Пошта" type="email" value={profile.email} readOnly />
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-accent"
          checked={values.wantsEmails}
          onChange={(event) => {
            setValues({ ...values, wantsEmails: event.target.checked });
            save.reset();
          }}
        />
        Надсилати сповіщення й нагадування на пошту
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={save.isPending}>
          Зберегти
        </Button>
        <p role="status" className={save.isError ? 'text-accent' : 'text-muted'}>
          {save.isError ? save.error.message : save.isSuccess ? 'Збережено' : ''}
        </p>
      </div>
    </form>
  );
}
