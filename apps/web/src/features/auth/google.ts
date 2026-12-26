import { useQuery } from '@tanstack/react-query';
import { supabase, supabaseUrl, supabaseKey } from '@/shared/api/supabase';

/** Кнопка з'являється сама, щойно вхід через Google увімкнуть у Supabase. */
export const useGoogleEnabled = () =>
  useQuery({
    queryKey: ['auth-settings'],
    queryFn: async ({ signal }) => {
      const response = await fetch(`${supabaseUrl}/auth/v1/settings`, { signal, headers: { apikey: supabaseKey! } });
      if (!response.ok) throw new Error('Налаштування входу не завантажились');
      return (await response.json()) as { external?: { google?: boolean } };
    },
    enabled: supabase !== null,
  }).data?.external?.google === true;

const STORAGE_KEY = 'login-return';
const MAX_AGE = 10 * 60_000;
export type LoginReturn = { next: string | null; state: unknown };

/**
 * Google повертає на /login без параметрів, тому місце, куди йшов гість, чекає в цій вкладці.
 * Так у списку дозволених адрес Supabase достатньо однієї точної адреси.
 */
export function startGoogleSignIn(back: LoginReturn) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...back, at: Date.now() }));
  return supabase!.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/login`, queryParams: { prompt: 'select_account' } },
  });
}

export function readLoginReturn(): LoginReturn | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as (LoginReturn & { at: number }) | null;
    return saved && Date.now() - saved.at < MAX_AGE ? saved : null;
  } catch {
    return null;
  }
}

/** Відмову Supabase передає в адресі: у параметрах або після #. */
export function googleErrorText({ search, hash }: { search: string; hash: string }): string | null {
  const sources = [new URLSearchParams(hash.replace(/^#/, '')), new URLSearchParams(search)];
  const error = sources.map((params) => params.get('error')).find(Boolean);
  if (!error) return null;
  return error === 'access_denied'
    ? 'Вхід через Google скасовано. Спробуйте ще раз або увійдіть із поштою.'
    : 'Увійти через Google не вийшло. Спробуйте ще раз або увійдіть із поштою.';
}
