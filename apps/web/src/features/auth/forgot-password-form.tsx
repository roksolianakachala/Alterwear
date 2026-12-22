import { useState, type FormEvent } from 'react';
import { supabase } from '@/shared/api/supabase';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { authErrorText } from './auth-errors';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return setError('Вхід ще не налаштовано.');
    setState('sending');
    const result = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/new-password`,
    });
    setError(result.error ? authErrorText(result.error) : undefined);
    setState(result.error ? 'idle' : 'sent');
  };

  // Не кажемо, чи є такий акаунт: чужу пошту не можна перевірити через цю форму.
  if (state === 'sent') {
    return (
      <p role="status" className="rounded-2xl bg-accent/15 p-4">
        Якщо на <strong className="break-all">{email}</strong> є акаунт, туди прийде лист із посиланням для нового пароля.
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <Field
        label="Пошта"
        type="email"
        autoComplete="email"
        required
        error={error}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Button type="submit" disabled={state === 'sending'} className="w-full">
        Надіслати лист
      </Button>
    </form>
  );
}
