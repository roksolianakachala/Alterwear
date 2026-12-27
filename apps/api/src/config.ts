import { z } from 'zod';
import { withPassword } from './db/connection-string.js';

/** Сервер не запуститься з неправильними налаштуваннями й одразу скаже, що не так. */
const environmentSchema = z.object({
  PORT: z.coerce.number().int().default(3000),
  WEB_ORIGIN: z
    .url()
    .default('http://localhost:5173')
    .transform((url) => new URL(url).origin),
  DATABASE_URL: z.string().min(1, 'Немає DATABASE_URL. Скопіюйте .env.example у .env'),
  DATABASE_PASSWORD: z.string().optional(),
  /** Хто стане першим адміністратором, коли увійде. Далі ролі роздає він сам. */
  ADMIN_EMAIL: z
    .union([z.literal(''), z.email()])
    .optional()
    .transform((email) => email?.toLowerCase() || undefined),
  /** Ключ API Brevo й підтверджена там адреса відправника. Без них сповіщення лишаються тільки на сайті. */
  BREVO_API_KEY: z.string().optional(),
  MAIL_FROM: z.union([z.literal(''), z.email()]).optional(),
  SUPABASE_URL: z
    .union([z.literal(''), z.url()])
    .optional()
    .transform((url) => url?.replace(/\/+$/, '') || undefined),
});

export function validateEnvironment(raw: Record<string, unknown>) {
  const result = environmentSchema.safeParse(raw);
  if (!result.success) throw new Error(`Помилка в налаштуваннях:\n${z.prettifyError(result.error)}`);
  const { DATABASE_PASSWORD, ...settings } = result.data;
  return { ...settings, DATABASE_URL: withPassword(settings.DATABASE_URL, DATABASE_PASSWORD) };
}
