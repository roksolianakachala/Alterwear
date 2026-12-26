import type { SavedLookRequest } from '@alterwear/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { looksOptions } from '@/entities/look/looks';
import { useSession } from '@/entities/session/session';
import { api } from '@/shared/api/http';
import { Button } from '@/shared/ui/button';
import { inputClass } from '@/shared/ui/field';

/** Без назви: її вводять тут. */
type Unnamed<T> = T extends unknown ? Omit<T, 'name'> : never;

export function SaveLook({ look, title }: { look: Unnamed<SavedLookRequest>; title: string }) {
  const { status, userId } = useSession();
  const { pathname, search } = useLocation();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const save = useMutation({
    mutationFn: () => api<void>('/me/looks', { method: 'POST', body: { ...look, name: name.trim() || title.slice(0, 60) } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: looksOptions(userId).queryKey }),
  });

  if (status !== 'signed-in') {
    return (
      <p className="mt-6 text-muted">
        <Link to={`/login?next=${encodeURIComponent(pathname + search)}`} className="font-semibold text-ink underline">
          Увійдіть
        </Link>
        , щоб зберегти образ.
      </p>
    );
  }
  return (
    <form
      className="mt-6"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <label htmlFor="look-name" className="mb-1.5 block text-sm font-semibold">
        Зберегти образ
      </label>
      <div className="flex gap-2">
        <input
          id="look-name"
          className={inputClass}
          maxLength={60}
          placeholder={title}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            save.reset();
          }}
        />
        <Button type="submit" variant="secondary" disabled={save.isPending}>
          Зберегти
        </Button>
      </div>
      <p role="status" className={`mt-2 text-sm ${save.isError ? 'text-accent' : 'text-muted'}`}>
        {save.error?.message}
        {save.isSuccess && (
          <>
            Збережено.{' '}
            <Link to="/looks" className="underline">
              Мої образи
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
