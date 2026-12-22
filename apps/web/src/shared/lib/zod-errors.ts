import type { z } from 'zod';

/** Перше повідомлення для кожного поля форми. */
export const fieldErrors = (error: z.ZodError | undefined): Record<string, string | undefined> =>
  Object.fromEntries([...(error?.issues ?? [])].reverse().map((issue) => [String(issue.path[0] ?? 'form'), issue.message]));
