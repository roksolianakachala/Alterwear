import { applyMigrations } from './apply-migrations.js';
import { createDatabase } from './client.js';
import { databaseUrl } from './env.js';
import * as t from './schema.js';
import { seedDatabase } from './seed-database.js';

/** Готує хмарну базу перед запуском сервера: оновлює таблиці, а порожню ще й наповнює каталогом. */
const { db, pool } = createDatabase(databaseUrl());
try {
  await applyMigrations(db);
  const isEmpty = (await db.select({ id: t.costumes.id }).from(t.costumes).limit(1)).length === 0;
  if (isEmpty) await seedDatabase(db);
  console.log(isEmpty ? 'Базу створено й наповнено' : 'Базу оновлено');
} finally {
  await pool.end();
}
