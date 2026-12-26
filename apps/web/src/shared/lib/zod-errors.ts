import type { z } from 'zod';

/** Перше повідомлення для кожного поля форми. Вкладене поле має ще й повний шлях: measurements.height. */
export const fieldErrors = (error: z.ZodError | undefined): Record<string, string | undefined> =>
  Object.fromEntries(
    [...(error?.issues ?? [])].reverse().flatMap(({ path, message }) => [
      [String(path[0] ?? 'form'), message],
      [path.join('.') || 'form', message],
    ]),
  );
