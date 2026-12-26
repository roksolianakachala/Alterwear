export type Language = 'uk' | 'en';

/** Ту саму назву читає index.html, щоб сторінка одразу знала свою мову. */
const KEY = 'language';

export const language: Language = document.documentElement.lang === 'en' ? 'en' : 'uk';
export const locale = language === 'en' ? 'en-GB' : 'uk-UA';

/** Сторінка відкривається заново, тому нова мова діє одразу всюди. */
export function setLanguage(next: Language) {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    return;
  }
  location.reload();
}
