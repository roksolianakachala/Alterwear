import { useSearchParams } from 'react-router';

/** Фільтри в адресі. Зміна будь-якого фільтра повертає на першу сторінку. */
export function useUrlState() {
  const [params, setParams] = useSearchParams();
  const update = (changes: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (!('page' in changes)) next.delete('page');
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: !('page' in changes) },
    );
  return { params, update };
}
