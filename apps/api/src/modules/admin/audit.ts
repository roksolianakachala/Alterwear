import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';

/** Записує дію працівника в журнал. Викликайте в тій самій транзакції, що й зміну. */
export async function audit(tx: DatabaseExecutor, actor: { id: string }, text: string, link: string | null = null) {
  await tx.execute(sql`insert into audit_log (actor_id, text, link) values (${actor.id}, ${text}, ${link})`);
}
