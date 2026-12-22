import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Button } from './button';
import { Message } from './message';

/** Показує вміст, коли дані завантажились, а до того очікування чи помилку. */
export function Loaded<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data);
  if (query.error) {
    return (
      <Message title="Не завантажилось" action={<Button onClick={() => query.refetch()}>Спробувати ще раз</Button>}>
        {query.error.message}
      </Message>
    );
  }
  return (
    <p role="status" className="text-muted">
      Завантажуємо…
    </p>
  );
}
