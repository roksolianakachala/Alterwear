const hryvnias = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH', maximumFractionDigits: 0 });
const plurals = new Intl.PluralRules('uk-UA');

/** У базі й API гроші зберігаються в копійках. */
export const formatPrice = (kopecks: number) => hryvnias.format(kopecks / 100);

const longDate = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** '2027-03-10' => '10 березня' */
export const formatDate = (date: string) => longDate.format(new Date(date));

export const formatPeriod = (from: string, to: string) =>
  from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;

/** plural(3, 'костюм', 'костюми', 'костюмів') => '3 костюми' */
export const plural = (count: number, one: string, few: string, many: string) => {
  const form = plurals.select(count);
  return `${count} ${form === 'one' ? one : form === 'few' ? few : many}`;
};
