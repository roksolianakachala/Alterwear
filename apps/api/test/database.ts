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

/** Піднімає окрему чисту базу для тестів. Робочу базу тести не чіпають. */
export default async function setup(project: TestProject) {
  const dir = '.local-db-test';
  await rm(dir, { recursive: true, force: true });
  const { server, url } = await startPostgres({ dir, port: 54330, persistent: false });
  const { db, pool } = createDatabase(url);
  await migrate(db, { migrationsFolder: 'drizzle' });
  await seedDatabase(db);
  await pool.end();
  project.provide('databaseUrl', url);
  return () => server.stop();
}
