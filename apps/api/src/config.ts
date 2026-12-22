import { z } from 'zod';

/** Сервер не запуститься з неправильними налаштуваннями й одразу скаже, що не так. */
const environmentSchema = z.object({
  PORT: z.coerce.number().int().default(3000),
  WEB_ORIGIN: z.url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1, 'Немає DATABASE_URL. Скопіюйте .env.example у .env'),
  SUPABASE_URL: z
    .union([z.literal(''), z.url()])
    .optional()
    .transform((url) => url?.replace(/\/+$/, '') || undefined),
});

export function validateEnvironment(raw: Record<string, unknown>) {
  const result = environmentSchema.safeParse(raw);
  if (!result.success) throw new Error(`Помилка в налаштуваннях:\n${z.prettifyError(result.error)}`);
  return result.data;
}
