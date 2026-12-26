import { rm } from 'node:fs/promises';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { TestProject } from 'vitest/node';
import { startPostgres } from '../scripts/postgres.js';
import { createDatabase } from '../src/db/client.js';
import { seedDatabase } from '../src/db/seed-database.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

/** Піднімає окрему чисту базу для тестів, із якої кожен файл бере копію. Робочу базу тести не чіпають. */
export default async function setup(project: TestProject) {
  // Власний порт дає запускати частини тестів одночасно, кожну зі своєю базою.
  const port = Number(process.env.TEST_DB_PORT ?? 54330);
  const dir = port === 54330 ? '.local-db-test' : `.local-db-test-${port}`;
  await rm(dir, { recursive: true, force: true });
  const { server, url } = await startPostgres({ dir, port, persistent: false });
  const { db, pool } = createDatabase(url);
  await migrate(db, { migrationsFolder: 'drizzle' });
  await seedDatabase(db);
  await pool.end();
  project.provide('databaseUrl', url);
  return () => server.stop();
}
