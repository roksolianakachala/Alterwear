import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';
import { applyMigrations } from './db/apply-migrations.js';
import type { Database } from './db/client.js';
import { isLocalDatabase } from './db/connection-string.js';
import { DB } from './db/database.module.js';

const app = await NestFactory.create(AppModule, { bufferLogs: true });
app.useLogger(app.get(Logger));
setupApp(app);
// Під час розробки нові міграції застосовуються самі, щоб код і база не розходилися.
if (process.env.NODE_ENV !== 'production' && isLocalDatabase(app.get(ConfigService).getOrThrow('DATABASE_URL'))) {
  await applyMigrations(app.get<Database>(DB));
}
await app.listen(app.get(ConfigService).getOrThrow<number>('PORT'));
