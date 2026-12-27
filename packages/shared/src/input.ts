import { z } from 'zod';

/**
 * Спільні правила для полів, які заповнює людина. Сторінка показує їхні повідомлення біля поля,
 * а сервер перевіряє те саме ще раз.
 */

// Запасний текст, коли правило не має свого пояснення.
z.config({ customError: () => 'Перевірте це значення' });

/** Невидимі й керівні символи людина не вводить, а база частини з них не приймає. Нові рядки лишаються. */
// eslint-disable-next-line no-control-regex
const INVISIBLE = /[\u0000-\u0008\u000b-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\ufeff]/g;
const tidy = (text: string) => text.replace(/\r\n?/g, '\n').replace(INVISIBLE, '').trim();

const LETTER = /\p{L}/u;

/** Необов'язковий текст. */
export const optionalText = (label: string, max: number) =>
  z.string().overwrite(tidy).max(max, `${label}: не довше ${max} символів`);

/** Обов'язковий текст: зі словами, а не лише з цифр чи крапок. */
export const requiredText = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label}: заповніть поле` })
    .overwrite(tidy)
    .min(1, `${label}: заповніть поле`)
    .min(min, `${label}: щонайменше ${min} символи`)
    .max(max, `${label}: не довше ${max} символів`)
    .regex(LETTER, `${label}: потрібні слова, а не лише цифри чи знаки`);

/** Пояснення для клієнта або журналу. */
export const reasonText = (message: string) =>
  z.string({ error: message }).overwrite(tidy).min(3, message).max(300, 'Не довше 300 символів').regex(LETTER, message);

/** Чому працівник відмовив або щось змінив. Це читає клієнт. */
export const clientReasonSchema = z.object({ reason: reasonText('Поясніть клієнту причину словами') });

export const searchText = z.string().overwrite(tidy).max(80, 'Пошук: не довше 80 символів');

/** Число з того, що ввели: з пробілами, комою чи крапкою. undefined: поле порожнє, NaN: це не число. */
export function numberFrom(text: string): number | undefined {
  const plain = text.replace(/\s/g, '').replace(',', '.');
  if (plain === '') return undefined;
  return /^[-−]?\d+(\.\d+)?$/.test(plain) ? Number(plain.replace('−', '-')) : NaN;
}

/** Сума в копійках. Межі пишемо в гривнях, бо саме їх бачить людина. */
export function money(label: string, min: number, max: number) {
  // Нерозривні пробіли між тисячами, як і в цінах на сайті.
  const top = String(max).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  const range = `${label}: від ${min} до ${top} грн`;
  return z
    .number({ error: `${label}: вкажіть суму цифрами` })
    .int(`${label}: вкажіть суму цифрами`)
    .min(min * 100, range)
    .max(max * 100, range);
}

/** Ціле число в межах. */
export const whole = (min: number, max: number) =>
  z
    .number({ error: 'Вкажіть число цифрами' })
    .int('Лише цілі числа')
    .min(min, `Від ${min} до ${max}`)
    .max(max, `Від ${min} до ${max}`);

export const personName = z
  .string({ error: 'Вкажіть ім’я' })
  .overwrite((text) => tidy(text).replace(/\s+/g, ' '))
  .min(1, 'Вкажіть ім’я')
  .min(2, 'Ім’я: щонайменше 2 літери')
  .max(80, 'Ім’я: не довше 80 символів')
  .regex(/^\p{L}[\p{L}\p{M}'’ʼ`. -]*$/u, 'Ім’я: лише літери, пробіл, дефіс і апостроф');

export const emailAddress = z
  .string({ error: 'Вкажіть пошту' })
  .overwrite(tidy)
  .min(1, 'Вкажіть пошту')
  .max(254, 'Пошта: не довше 254 символів')
  .regex(z.regexes.email, 'Вкажіть адресу на зразок name@example.com');

/** Довші за 72 байти паролі сервіс входу обрізає. */
export const newPassword = z
  .string({ error: 'Вкажіть пароль' })
  .min(1, 'Вкажіть пароль')
  .min(8, 'Пароль: щонайменше 8 символів')
  .refine((text) => new TextEncoder().encode(text).length <= 72, 'Пароль задовгий. Вистачить 8–30 символів.')
  .refine((text) => LETTER.test(text) && /\d/.test(text), 'Пароль: потрібні щонайменше одна літера й одна цифра');

/** Український номер можна писати й без +380, іноземний лише з кодом країни. Порожній рядок прибирає номер. */
export const phoneNumber = z
  .string()
  .transform((text) =>
    text
      .replace(/[\s().-]/g, '')
      .replace(/^00/, '+')
      .replace(/^0(?=\d{9}$)/, '+380')
      .replace(/^380(?=\d{9}$)/, '+380'),
  )
  .pipe(z.string().regex(/^(\+380[1-9]\d{8}|\+(?!380)[1-9]\d{8,14})?$/, 'Телефон: лише цифри, на зразок +380 67 123 45 67'));

/** Перевіряє зв'язки між полями, навіть коли в інших полях уже є помилка: людина бачить усе одразу. */
export const ALWAYS = { when: ({ value }: { value: unknown }) => typeof value === 'object' && value !== null };
