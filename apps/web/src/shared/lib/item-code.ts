/** Етикетка веде на річ у кабінеті, тому її можна відкрити й звичайною камерою телефона. */
export const itemUrl = (code: string) => `${window.location.origin}/manager/items?q=${encodeURIComponent(code)}`;

/** Код речі з відсканованої етикетки або з того, що ввели руками. */
export function codeFrom(text: string): string {
  let code = text;
  try {
    code = new URL(text).searchParams.get('q') ?? text;
  } catch {
    // Не посилання, отже сам код.
  }
  return code.trim().toUpperCase();
}
