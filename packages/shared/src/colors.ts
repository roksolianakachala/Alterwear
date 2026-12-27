/** Назви кольорів, які знає система. Для інших назв показуємо сірий, а за відтінком їх не шукаємо. */
const COLORS: Record<string, string> = {
  бордовий: '#8f1428',
  вишневий: '#6e1023',
  червоний: '#b3202c',
  малиновий: '#b81f56',
  кораловий: '#e8705c',
  рожевий: '#e59ab0',
  помаранчевий: '#e0762a',
  теракотовий: '#b4552f',
  мідний: '#a9603a',
  бронзовий: '#8d6530',
  золотий: '#d99a2b',
  гірчичний: '#c09a2a',
  жовтий: '#eac83c',
  кремовий: '#f0dfba',
  бежевий: '#d3b994',
  коричневий: '#6b4426',
  шоколадний: '#452a1c',
  оливковий: '#6f7032',
  салатовий: '#9cc35a',
  зелений: '#2f6b3c',
  смарагдовий: '#0c5a42',
  "м'ятний": '#9fd6bd',
  бірюзовий: '#1f9a9c',
  блакитний: '#7fb4dd',
  синій: '#23408f',
  'темно-синій': '#16244f',
  фіолетовий: '#5b3a94',
  бузковий: '#b096d0',
  сливовий: '#5a2450',
  білий: '#efe6d8',
  срібний: '#c4c8cd',
  сірий: '#7d7f85',
  графітовий: '#3f4147',
  чорний: '#1d1b20',
};

export const colorHex = (name: string) => COLORS[name.toLowerCase()] ?? '#7d7f85';

/** OKLab: у цих координатах відстань між кольорами близька до того, як їх розрізняє око. */
function oklab(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ] as const;
}

const CLOSE = 0.13;
/** Менша насиченість це вже сірий, білий або чорний: відтінку в них не видно. */
const NEUTRAL = 0.035;

/**
 * Наскільки різні два кольори. Світліший чи темніший той самий колір схожіший, ніж інший колір
 * тієї самої світлоти, а блакитному ближчий синій, ніж сірий.
 */
function difference(first: string, second: string) {
  const [l1, a1, b1] = oklab(first);
  const [l2, a2, b2] = oklab(second);
  const [c1, c2] = [Math.hypot(a1, b1), Math.hypot(a2, b2)];
  const hue = Math.sqrt(Math.max(0, (a1 - a2) ** 2 + (b1 - b2) ** 2 - (c1 - c2) ** 2));
  const isOneNeutral = c1 < NEUTRAL !== c2 < NEUTRAL;
  return Math.hypot((l1 - l2) * 0.4, (c1 - c2) * 0.6, hue * 2.1) + (isOneNeutral ? 0.12 : 0);
}

/**
 * Які з наявних кольорів близькі до відтінку, найсхожіші спершу.
 * Якщо близьких немає, лишається один найсхожіший, тому вибір відтінку завжди щось знаходить.
 */
export function closestColors(shade: string, available: string[]): { names: string[]; isClose: boolean } {
  const known = available
    .filter((name) => name.toLowerCase() in COLORS)
    .map((name) => ({ name, gap: difference(shade, colorHex(name)) }))
    .sort((a, b) => a.gap - b.gap);
  const close = known.filter(({ gap }) => gap <= CLOSE);
  return { names: (close.length > 0 ? close : known.slice(0, 1)).map(({ name }) => name), isClose: close.length > 0 };
}
