import { catalogQuerySchema, kyivDate } from '@alterwear/shared';
import { useSearchParams } from 'react-router';

/**
 * Фільтри живуть в адресі сторінки: їх можна надіслати посиланням,
 * а кнопка «Назад» повертає попередній вибір.
 */
export function useCatalogFilters() {
  const [params, setParams] = useSearchParams();
  const parsed = catalogQuerySchema.safeParse(Object.fromEntries(params));

  const update = (changes: Record<string, string>, options?: { replace?: boolean }) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (!('page' in changes)) next.delete('page');
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, options);

  const query = params.get('q');
  return {
    params,
    /** Замість костюмів показуємо сімейні теми. */
    isFamily: params.get('for') === 'family',
    /** Розмір, колір і дати родина вибирає в самій темі, тому з фільтрів лишається тільки пошук. */
    showFamilies: () => setParams({ ...(query && { q: query }), for: 'family' }),
    error: !parsed.success
      ? (parsed.error.issues[0]?.message ?? 'Перевірте фільтри')
      : parsed.data.from && parsed.data.from < kyivDate()
        ? 'Ця дата вже минула'
        : null,
    update,
    reset: () => setParams({}),
  };
}
