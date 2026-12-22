import { eq } from 'drizzle-orm';
import { createDatabase } from './client.js';
import { databaseUrl } from './env.js';
import { profiles } from './schema.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error('Вкажіть пошту: pnpm db:manager name@example.com');

const { db, pool } = createDatabase(databaseUrl());
try {
  const updated = await db.update(profiles).set({ role: 'manager' }).where(eq(profiles.email, email)).returning();
  console.log(
    updated.length > 0
      ? `${email} тепер менеджер. Оновіть сторінку сайту.`
      : `Користувача ${email} немає. Спершу зареєструйтеся й увійдіть на сайті.`,
  );
} finally {
  await pool.end();
}
