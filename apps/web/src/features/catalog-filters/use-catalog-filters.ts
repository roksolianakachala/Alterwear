import { AUDIENCES, catalogQuerySchema, kyivDate, type Measurements } from '@alterwear/shared';
import { useLocation, useSearchParams } from 'react-router';

type Options = { replace?: boolean; measurements?: Measurements | null };

/**
 * Фільтри живуть в адресі сторінки: їх можна надіслати посиланням, а кнопка «Назад» повертає попередній вибір.
 * Мірки лише в історії браузера: у посилання вони не мають потрапляти.
 */
export function useCatalogFilters() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const measurements = (location.state as { measurements?: Measurements } | null)?.measurements ?? null;
  const parsed = catalogQuerySchema.safeParse(Object.fromEntries(params));
  const isMatching = params.get('for') === 'me';

  const update = (changes: Record<string, string>, { replace, measurements: next = measurements }: Options = {}) =>
    setParams(
      (current) => {
        const result = new URLSearchParams(current);
        if (!('page' in changes)) result.delete('page');
        for (const [key, value] of Object.entries(changes)) {
          if (value) result.set(key, value);
          else result.delete(key);
        }
        return result;
      },
      { replace, state: next ? { measurements: next } : null },
    );

  const query = params.get('q');
  return {
    params,
    audience: AUDIENCES.find((item) => item === params.get('audience')),
    measurements,
    /** Замість костюмів показуємо сімейні теми. */
    isFamily: params.get('for') === 'family',
    /** Замість списку костюмів показуємо комплекти, які склала система. */
    isMatching,
    setMatching: (isOn: boolean) => {
      update({ for: isOn ? 'me' : '' });
      // Список костюмів довгий, а підбір починається зверху.
      window.scrollTo(0, 0);
    },
    /** Розмір, колір і дати родина вибирає в самій темі, тому з фільтрів лишається тільки пошук. */
    showFamilies: () => setParams({ ...(query && { q: query }), for: 'family' }),
    error: !parsed.success
      ? (parsed.error.issues[0]?.message ?? 'Перевірте фільтри')
      : parsed.data.from && parsed.data.from < kyivDate()
        ? 'Ця дата вже минула'
        : null,
    update,
    reset: () => setParams(isMatching ? { for: 'me' } : {}),
  };
}

export type Filters = ReturnType<typeof useCatalogFilters>;
