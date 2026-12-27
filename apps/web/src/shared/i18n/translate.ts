import { language } from './language';

/**
 * Код і база написані українською, а переклад відбувається в останню мить перед показом.
 * Спершу шукаємо текст у словнику цілком, потім за шаблоном зі змінними частинами
 * («Бронь №{0}»), далі по реченнях і за переліком. Чого в словнику немає (імена, відгуки),
 * лишається як написано.
 */
export type Dictionary = Record<string, string>;
type Pattern = { regex: RegExp; translation: string; letters: number; hasTail: boolean };

const CYRILLIC = /[а-яіїєґ]/i;
export const lettersIn = (text: string) => text.match(/[а-яіїєґ]/gi)?.length ?? 0;
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const uncapitalized = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function createTranslator(dictionary: Dictionary): (text: string) => string {
  const words = new Map(Object.entries(dictionary));
  const patterns: Pattern[] = Object.entries(dictionary)
    .filter(([text]) => text.includes('{0}'))
    .map(([text, translation]) => ({
      // Після речення працівник міг додати власне пояснення.
      regex: new RegExp(
        `^${text.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.*?)')}${text.endsWith('.') ? '( .+)?' : ''}$`,
        's',
      ),
      hasTail: text.endsWith('.'),
      translation,
      letters: lettersIn(text),
    }))
    .sort((a, b) => b.letters - a.letters);
  const known = new Map<string, string>();

  const word = (text: string): string | undefined => {
    const exact = words.get(text);
    if (exact !== undefined) return exact;
    const other = words.get(capitalized(text));
    if (other !== undefined) return uncapitalized(other);
    const lower = words.get(uncapitalized(text));
    if (lower !== undefined) return capitalized(lower);
    const bare = /[^.]\.$/.test(text) ? word(text.slice(0, -1)) : undefined;
    return bare && `${bare}.`;
  };

  /** Перекладає частини, а розділові знаки між ними лишає. */
  const byParts = (text: string, separator: RegExp) => {
    const parts = text.split(separator);
    return parts.length > 1 ? parts.map((part, index) => (index % 2 ? part : translate(part))).join('') : undefined;
  };

  function* variants(text: string) {
    yield byParts(text, /((?<=[.!?]) (?=[А-ЯІЇЄҐ«\d]))/);
    for (const { regex, translation, letters, hasTail } of patterns) {
      const found = regex.exec(text)?.slice(1);
      if (!found) continue;
      const tail = hasTail ? translate(found.pop() ?? '') : '';
      const values = found.map((value) => translate(value));
      // Короткий шаблон на зразок «{0} з {1}» легко сплутати зі звичайним реченням.
      if (letters < 4 && values.some((value) => CYRILLIC.test(value))) continue;
      yield translation.replace(/\{(\d)\}/g, (_, index) => values[Number(index)]!) + tail;
    }
    const list = byParts(text, /([,;:()·]\s*|\s?→\s?)/);
    if (list !== undefined && !CYRILLIC.test(list)) yield list;
  }

  function translate(source: string): string {
    if (!CYRILLIC.test(source)) return source;
    const saved = known.get(source);
    if (saved !== undefined) return saved;
    const text = source.trim();
    let best = word(text) ?? text;
    if (best === text) {
      // Імена людей лишаються українськими, тому беремо варіант, де неперекладеного найменше.
      for (const variant of variants(text)) {
        if (variant === undefined || lettersIn(variant) >= lettersIn(best)) continue;
        best = variant;
        if (!CYRILLIC.test(best)) break;
      }
    }
    const start = source.length - source.trimStart().length;
    const result = source.slice(0, start) + best + source.slice(start + text.length);
    known.set(source, result);
    return result;
  }
  return translate;
}

/** Українська назва за англійським запитом: пошук на сервері знає лише українські слова. */
export function findOriginal(dictionary: Dictionary, query: string): string {
  const wanted = query.trim().toLowerCase();
  const found = Object.entries(dictionary)
    .map(([text, translation]) => ({ text, translation: translation.toLowerCase() }))
    .filter(({ text, translation }) => text.length <= 40 && !text.includes('{0}') && translation.includes(wanted))
    .sort((a, b) => a.translation.length - b.translation.length);
  return found[0]?.text ?? query;
}

let original = (query: string) => query;
let translator = (text: string) => text;

/** Словник вантажиться лише тим, хто вибрав англійську. */
export async function loadDictionary() {
  if (language !== 'en') return;
  const { default: dictionary } = await import('./en');
  translator = createTranslator(dictionary);
  original = (query) => findOriginal(dictionary, query);
}

export const toOriginal = (query: string): string => original(query);

/** Потрібен лише поза розміткою: у заголовку вкладки, у вікні підтвердження. Текст на сторінці перекладається сам. */
export const translate = (text: string): string => translator(text);
