import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Database } from './client.js';

export const applyMigrations = (db: Database) => migrate(db, { migrationsFolder: 'drizzle' });
