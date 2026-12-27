import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDatabase } from '../src/db/client.js';
import { keepServerAwake, scheduleWakeUp } from '../src/db/keep-awake.js';
import { copyDatabase } from './app.js';

describe('Розклад, що будить сервер', () => {
  let connection: ReturnType<typeof createDatabase>;

  beforeAll(async () => {
    connection = createDatabase(await copyDatabase());
  });
  afterAll(() => connection.pool.end());

  it('не зупиняє запуск, коли база не має розкладу', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await keepServerAwake(connection.db, 'https://api.example.com')).toBe(false);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('звертається до перевірки сервера кожні 10 хвилин', async () => {
    const { db } = connection;
    // Замінники функцій pg_cron і pg_net, яких немає в тестовій базі.
    await db.execute(sql`create schema cron`);
    await db.execute(sql`create schema net`);
    await db.execute(sql`create table cron.job (jobname text primary key, schedule text, command text)`);
    await db.execute(sql`create function cron.schedule(text, text, text) returns void language sql as
      'insert into cron.job values ($1, $2, $3) on conflict (jobname) do update set command = $3'`);
    await db.execute(
      sql`create function net.http_get(url text, timeout_milliseconds int) returns text language sql as 'select url'`,
    );

    await scheduleWakeUp(db, 'https://api.example.com/');
    await scheduleWakeUp(db, 'https://api.example.com/');

    const { rows } = await db.execute<{ schedule: string; command: string }>(sql`select * from cron.job`);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.schedule).toBe('*/10 * * * *');
    const call = await db.execute(sql.raw(rows[0]!.command));
    expect(call.rows).toEqual([{ http_get: 'https://api.example.com/health/ready' }]);
  });
});
