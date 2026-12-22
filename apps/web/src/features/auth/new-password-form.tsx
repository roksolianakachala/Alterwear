import { useState, type FormEvent } from 'react';
import { supabase } from '@/shared/api/supabase';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { authErrorText, MIN_PASSWORD } from './auth-errors';

export function NewPasswordForm() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < MIN_PASSWORD) return setError('Щонайменше 8 символів');
    setState('saving');
    const result = await supabase!.auth.updateUser({ password });
    setError(result.error ? authErrorText(result.error) : undefined);
    setState(result.error ? 'idle' : 'saved');
    if (!result.error) setPassword('');
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field
        label="Новий пароль"
        type="password"
        autoComplete="new-password"
        hint="Щонайменше 8 символів"
        error={error}
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          setState('idle');
        }}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={state === 'saving' || !password}>
          Зберегти пароль
        </Button>
        <p role="status" className="text-muted">
          {state === 'saved' && 'Пароль змінено'}
        </p>
      </div>
    </form>
  );
}
