import type { z } from 'zod';
import { useState, type FocusEvent, type FormEvent } from 'react';
import { fieldErrors } from './zod-errors';

type Control = HTMLElement & { name?: string; value?: string };

/**
 * Перевіряє форму за спільною схемою. Помилка з'являється, коли людина заповнила поле й пішла далі,
 * і зникає, щойно значення виправили. Порожні поля чекають на кнопку.
 */
export function useFormCheck<Schema extends z.ZodType>(schema: Schema, values: unknown) {
  const [visited, setVisited] = useState<readonly string[]>([]);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const parsed = schema.safeParse(values);
  const all = fieldErrors(parsed.error);
  const errors = isSubmitted ? all : Object.fromEntries(Object.entries(all).filter(([name]) => visited.includes(name)));

  return {
    errors,
    /** Загальна підказка біля кнопки потрібна лише після спроби надіслати. */
    hasErrors: isSubmitted && Object.keys(errors).length > 0,
    /** Для <form onBlur>. Поле впізнаємо за name. */
    onBlur: ({ target }: FocusEvent<HTMLFormElement>) => {
      const { name, value } = target as Control;
      if (name && value && !visited.includes(name)) setVisited([...visited, name]);
    },
    /** Повертає перевірені дані або переводить до першого поля з помилкою. */
    submit: (event: FormEvent<HTMLFormElement>): z.output<Schema> | undefined => {
      event.preventDefault();
      setIsSubmitted(true);
      if (parsed.success) return parsed.data;
      const form = event.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return undefined;
    },
    reset: () => {
      setVisited([]);
      setIsSubmitted(false);
    },
  };
}
