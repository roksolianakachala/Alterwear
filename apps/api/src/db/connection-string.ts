/** Лише база на цьому комп'ютері. Хмарну оновлює окрема команда. */
export const isLocalDatabase = (url: string) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname);

/**
 * Supabase дає рядок із позначкою [YOUR-PASSWORD]. Пароль можна задати окремо,
 * тоді символи @, # чи / у ньому не зламають адресу.
 */
export function withPassword(url: string, password?: string): string {
  if (!password) return url;
  return url
    .trim()
    .replace(/^(postgres(?:ql)?:\/\/[^:@/]+)(?::.*)?@/, (_, start: string) => `${start}:${encodeURIComponent(password)}@`);
}
