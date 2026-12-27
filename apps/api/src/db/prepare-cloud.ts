import { applyMigrations } from './apply-migrations.js';
import { createDatabase } from './client.js';
import { databaseUrl } from './env.js';
import { keepServerAwake } from './keep-awake.js';
import * as t from './schema.js';
import { seedChildren, seedDatabase, seedFamilies, seedSeasonal } from './seed-database.js';

/** Готує хмарну базу перед запуском сервера: оновлює таблиці, а порожню ще й наповнює каталогом. */
const { db, pool } = createDatabase(databaseUrl());
try {
  await applyMigrations(db);
  const isEmpty = (await db.select({ id: t.costumes.id }).from(t.costumes).limit(1)).length === 0;
  if (isEmpty) await seedDatabase(db);
  // Дитячі версії й сезонна колекція з'явилися пізніше за каталог, тому наявній базі додаємо їх один раз.
  else
    await db.transaction(async (tx) => {
      await seedChildren(tx);
      await seedSeasonal(tx);
      await seedFamilies(tx);
    });
  // Цю адресу Render задає сам, тож деінде розклад не вмикається.
  const serverUrl = process.env.RENDER_EXTERNAL_URL;
  if (serverUrl && (await keepServerAwake(db, serverUrl))) console.log('Розклад, що будить сервер, увімкнено');
  console.log(isEmpty ? 'Базу створено й наповнено' : 'Базу оновлено');
} finally {
  await pool.end();
}
