import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDatabase } from './client.js';
import { databaseUrl } from './env.js';

const { db, pool } = createDatabase(databaseUrl());
try {
  await migrate(db, { migrationsFolder: 'drizzle' });
  console.log('Міграції застосовано');
} finally {
  await pool.end();
}
