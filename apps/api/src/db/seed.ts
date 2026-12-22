import { createDatabase } from './client.js';
import { databaseUrl } from './env.js';
import { seedDatabase } from './seed-database.js';

const { db, pool } = createDatabase(databaseUrl());
try {
  await seedDatabase(db);
  console.log('Тестові дані на місці');
} finally {
  await pool.end();
}
