import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { supabase } from '@/shared/api/supabase';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { authErrorText, MIN_PASSWORD } from './auth-errors';

const signInSchema = z.object({
  fullName: z.string(),
  email: z.email('Вкажіть адресу на зразок name@example.com'),
  password: z.string().min(1, 'Вкажіть пароль'),
});
const signUpSchema = signInSchema.extend({
  fullName: z.string().trim().min(2, 'Вкажіть ім’я'),
  password: z.string().min(MIN_PASSWORD, 'Щонайменше 8 символів'),
});
type Values = z.infer<typeof signInSchema>;

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const isSignUp = mode === 'sign-up';
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(isSignUp ? signUpSchema : signInSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });
  const { errors, isSubmitting } = formState;

  if (!supabase) {
    return (
      <p className="rounded-2xl bg-accent/15 p-4">
        Вхід ще не налаштовано. Впишіть адресу проєкту Supabase та ключ у файл <code>apps/web/.env</code>.
      </p>
    );
  }
  const auth = supabase.auth;

  const submit = async ({ fullName, email, password }: Values) => {
    const { data, error } = isSignUp
      ? await auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin },
        })
      : await auth.signInWithPassword({ email, password });
    if (error) {
      setError('root', { message: authErrorText(error) });
    } else if (!data.session) {
      setSentTo(email);
    }
    // Після успішного входу сесія зміниться, і сторінка входу перенаправить сама.
  };

  if (sentTo) {
    return (
      <p role="status" className="rounded-2xl bg-accent/15 p-4">
        Ми надіслали лист на <strong>{sentTo}</strong>. Відкрийте посилання в ньому, щоб завершити реєстрацію.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
      {isSignUp && <Field label="Ім’я" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />}
      <Field label="Пошта" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      <Field
        label="Пароль"
        type="password"
        autoComplete={isSignUp ? 'new-password' : 'current-password'}
        hint={isSignUp ? 'Щонайменше 8 символів' : undefined}
        error={errors.password?.message}
        {...register('password')}
      />
      {errors.root && (
        <p role="alert" className="text-accent">
          {errors.root.message}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSignUp ? 'Зареєструватися' : 'Увійти'}
      </Button>
    </form>
  );
}
