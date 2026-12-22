import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export type Database = NodePgDatabase<typeof schema>;

/** База або відкрита транзакція: запити однакові для обох. */
export type DatabaseExecutor = Pick<Database, 'execute'>;

/** snake_case у базі, camelCase у коді: перетворення робить Drizzle. */
export function createDatabase(url: string): { db: Database; pool: Pool } {
  const pool = new Pool({ connectionString: url, max: 10 });
  return { db: drizzle(pool, { schema, casing: 'snake_case' }), pool };
}
