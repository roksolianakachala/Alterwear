import { newPasswordSchema } from '@alterwear/shared';
import { useState, type FormEvent } from 'react';
import { supabase } from '@/shared/api/supabase';
import { useFormCheck } from '@/shared/lib/use-form-check';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { authErrorText, PASSWORD_HINT } from './auth-errors';

export function NewPasswordForm() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');

  const check = useFormCheck(newPasswordSchema, { password });
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    if (!check.submit(event)) return;
    setState('saving');
    const result = await supabase!.auth.updateUser({ password });
    setError(result.error ? authErrorText(result.error) : undefined);
    setState(result.error ? 'idle' : 'saved');
    if (result.error) return;
    setPassword('');
    check.reset();
  };

  return (
    <form onSubmit={submit} onBlur={check.onBlur} noValidate className="space-y-4">
      <Field
        label="Новий пароль"
        type="password"
        autoComplete="new-password"
        name="password"
        hint={PASSWORD_HINT}
        error={check.errors.password ?? error}
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          setError(undefined);
          setState('idle');
        }}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={state === 'saving'}>
          Зберегти пароль
        </Button>
        <p role="status" className="text-muted">
          {state === 'saved' && 'Пароль змінено'}
        </p>
      </div>
    </form>
  );
}
