import { applyMigrations } from './apply-migrations.js';
import { createDatabase } from './client.js';
import { databaseUrl } from './env.js';

const { db, pool } = createDatabase(databaseUrl());
try {
  await applyMigrations(db);
  console.log('Міграції застосовано');
} finally {
  await pool.end();
}
