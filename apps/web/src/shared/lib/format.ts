import { language, locale } from '@/shared/i18n/language';
import { translate } from '@/shared/i18n/translate';

const hryvnias = new Intl.NumberFormat(locale, { style: 'currency', currency: 'UAH', maximumFractionDigits: 0 });
const plurals = new Intl.PluralRules(locale);

/** У базі й API гроші зберігаються в копійках. */
export const formatPrice = (kopecks: number) => hryvnias.format(kopecks / 100);

const longDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** '2027-03-10' => '10 березня' */
export const formatDate = (date: string) => longDate.format(new Date(date));

export const formatPeriod = (from: string, to: string) =>
  from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;

/** plural(3, 'костюм', 'костюми', 'костюмів') => '3 костюми' */
export const plural = (count: number, one: string, few: string, many: string) => {
  const form = plurals.select(count);
  if (language === 'en') return `${count} ${translate(form === 'one' ? one : many)}`;
  return `${count} ${form === 'one' ? one : form === 'few' ? few : many}`;
};

const dateTime = new Intl.DateTimeFormat(locale, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Kyiv',
});

/** Мить часу за Києвом: '22 груд., 15:10' */
export const formatDateTime = (moment: string) => dateTime.format(new Date(moment));

/** formatMonth('2027-03') => 'березень 2027 р.', коротко: 'бер.' */
export const formatMonth = (month: string, style: 'long' | 'short' = 'long') =>
  new Date(`${month}-01`).toLocaleDateString(locale, {
    month: style,
    year: style === 'long' ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
