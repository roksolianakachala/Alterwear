import { eq } from 'drizzle-orm';
import { createDatabase } from './client.js';
import { databaseUrl } from './env.js';
import { profiles } from './schema.js';

const role = process.argv[2] === 'admin' ? 'admin' : 'manager';
const email = process.argv[3]?.trim().toLowerCase();
if (!email) throw new Error(`Вкажіть пошту: pnpm db:${role} name@example.com`);

const { db, pool } = createDatabase(databaseUrl());
try {
  const updated = await db.update(profiles).set({ role }).where(eq(profiles.email, email)).returning();
  console.log(
    updated.length > 0
      ? `${email} тепер ${role === 'admin' ? 'адміністратор' : 'менеджер'}. Оновіть сторінку сайту.`
      : `Користувача ${email} немає. Спершу зареєструйтеся й увійдіть на сайті.`,
  );
} finally {
  await pool.end();
}
