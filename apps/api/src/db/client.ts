import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { isLocalDatabase } from './connection-string.js';
import * as schema from './schema.js';

export type Database = NodePgDatabase<typeof schema>;

/** База або відкрита транзакція: запити однакові для обох. */
export type DatabaseExecutor = Pick<Database, 'execute'>;

/** snake_case у базі, camelCase у коді: перетворення робить Drizzle. */
export function createDatabase(url: string): { db: Database; pool: Pool } {
  const pool = new Pool({
    connectionString: url,
    // Безкоштовний Supabase дозволяє 15 з'єднань, а під час оновлення працюють дві копії сервера.
    max: 6,
    // З хмарною базою трафік шифруємо. Сертифікат Supabase підписаний власним центром, тому його не звіряємо.
    ssl: isLocalDatabase(url) ? undefined : { rejectUnauthorized: false },
  });
  return { db: drizzle(pool, { schema, casing: 'snake_case' }), pool };
}
