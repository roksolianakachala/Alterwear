import { sql } from 'drizzle-orm';
import type { Database } from './client.js';

/**
 * Безкоштовний сервер Render засинає після 15 хвилин без запитів і прокидається близько хвилини.
 * Тому база Supabase сама звертається до нього кожні 10 хвилин. Адреса перевірки торкається й бази.
 */
export async function scheduleWakeUp(db: Database, serverUrl: string): Promise<void> {
  const address = `${serverUrl.replace(/\/+$/, '')}/health/ready`;
  // Завдання з тією самою назвою оновлюється, а не дублюється. Сплячому серверу даємо час прокинутися.
  await db.execute(sql`
    select cron.schedule(
      'alterwear-keep-awake',
      '*/10 * * * *',
      format('select net.http_get(url := %L, timeout_milliseconds := 90000)', ${address}::text)
    )`);
}

/** Вмикає розклад у хмарній базі. Без нього сервер лише засинає, тому помилка не зупиняє запуск. */
export async function keepServerAwake(db: Database, serverUrl: string): Promise<boolean> {
  try {
    await db.execute(sql`create extension if not exists pg_cron with schema pg_catalog`);
    await db.execute(sql`create extension if not exists pg_net with schema extensions`);
    await scheduleWakeUp(db, serverUrl);
    return true;
  } catch (error) {
    console.warn('Не вдалося ввімкнути розклад, що будить сервер', error);
    return false;
  }
}
