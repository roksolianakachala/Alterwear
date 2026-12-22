import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Database } from './client.js';

export const applyMigrations = (db: Database) => migrate(db, { migrationsFolder: 'drizzle' });

/** Лише база на цьому комп'ютері. Хмарну оновлює окрема команда db:migrate. */
export const isLocalDatabase = (url: string) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname);
