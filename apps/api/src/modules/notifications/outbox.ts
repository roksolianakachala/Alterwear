import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';

/** Записує подію в тій самій транзакції, що й зміну. Сповіщення за нею створить NotificationsJob. */
export async function recordEvent(tx: DatabaseExecutor, type: string, payload: object) {
  await tx.execute(sql`insert into outbox_events (type, payload) values (${type}, ${JSON.stringify(payload)}::jsonb)`);
}
