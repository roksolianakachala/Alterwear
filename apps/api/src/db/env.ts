import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

/** Для команд бази, що працюють без NestJS. */
export function databaseUrl(): string {
  if (existsSync('.env')) loadEnvFile('.env');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Немає DATABASE_URL. Скопіюйте apps/api/.env.example у apps/api/.env');
  return url;
}
