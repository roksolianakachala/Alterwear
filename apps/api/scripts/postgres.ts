import { existsSync } from 'node:fs';
import EmbeddedPostgres from 'embedded-postgres';

/**
 * Справжній PostgreSQL 17 із npm-пакета, без Docker.
 * Локаль потрібна, щоб pg_trgm розпізнавав українські літери.
 */
export async function startPostgres(options: { dir: string; port: number; persistent: boolean }) {
  const server = new EmbeddedPostgres({
    databaseDir: options.dir,
    port: options.port,
    user: 'postgres',
    password: 'postgres',
    persistent: options.persistent,
    initdbFlags: ['--encoding=UTF8', `--locale=${process.platform === 'win32' ? 'uk-UA' : 'C.UTF-8'}`],
    onLog: () => undefined,
  });
  const isNew = !existsSync(`${options.dir}/PG_VERSION`);
  if (isNew) await server.initialise();
  await server.start();
  if (isNew) await server.createDatabase('alterwear');
  return { server, url: `postgresql://postgres:postgres@localhost:${options.port}/alterwear` };
}
