import { createDatabase } from './client.js';
import { databaseUrl } from './env.js';
import { seedDatabase } from './seed-database.js';

const { db, pool } = createDatabase(databaseUrl());
try {
  console.log((await seedDatabase(db)) ? 'Тестові дані додано' : 'У базі вже є костюми, нічого не змінено');
} finally {
  await pool.end();
}
