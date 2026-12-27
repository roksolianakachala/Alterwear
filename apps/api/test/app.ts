import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { Client } from 'pg';
import { inject } from 'vitest';
import type { Database } from '../src/db/client.js';

const SUPABASE_URL = 'https://test.supabase.co';

type TokenOverrides = {
  issuer?: string;
  audience?: string;
  expires?: string;
  key?: CryptoKey;
  email?: string;
  metadata?: object;
};

export type TestApp = {
  app: INestApplication;
  db: Database;
  token: (userId: string, overrides?: TokenOverrides) => Promise<string>;
};

/** Кожен файл тестів має свою копію заповненої бази, тому порядок запуску файлів нічого не змінює. */
export async function copyDatabase(): Promise<string> {
  const url = new URL(inject('databaseUrl'));
  const source = url.pathname.slice(1);
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  // Копіювати можна лише базу, до якої ніхто не під'єднаний, тому заходимо в сусідню.
  url.pathname = '/postgres';
  const client = new Client({ connectionString: url.href });
  await client.connect();
  try {
    await client.query(`create database ${name} template ${source}`);
  } finally {
    await client.end();
  }
  url.pathname = `/${name}`;
  return url.href;
}

/** Справжній сервер і справжня база. Підмінено лише ключі Supabase та лічильник запитів. */
export async function startApp(): Promise<TestApp> {
  // Налаштування мають бути задані до завантаження AppModule.
  process.env.DATABASE_URL = await copyDatabase();
  process.env.SUPABASE_URL = SUPABASE_URL;
  process.env.ADMIN_EMAIL = 'owner@example.com';
  process.env.LOG_LEVEL = process.env.TEST_LOG ?? 'silent';
  // Фонові задачі тести запускають самі.
  process.env.JOBS = 'off';

  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: 'test', alg: 'ES256' }] });

  const { AppModule } = await import('../src/app.module.js');
  const { setupApp } = await import('../src/app.setup.js');
  const { TokenVerifier } = await import('../src/auth/token-verifier.js');
  const { DB } = await import('../src/db/database.module.js');

  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(TokenVerifier)
    .useValue(new TokenVerifier(SUPABASE_URL, jwks))
    .overrideProvider(ThrottlerStorage)
    .useValue({ increment: async () => ({ totalHits: 1, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
    .compile();
  const app = module.createNestApplication();
  setupApp(app);
  await app.init();

  return {
    app,
    db: app.get(DB),
    token: (userId, overrides = {}) =>
      // Роль manager у токені навмисна: сервер не має їй вірити.
      new SignJWT({
        email: overrides.email ?? `${userId}@example.com`,
        user_metadata: { role: 'manager', ...overrides.metadata },
      })
        .setProtectedHeader({ alg: 'ES256', kid: 'test' })
        .setSubject(userId)
        .setIssuer(overrides.issuer ?? `${SUPABASE_URL}/auth/v1`)
        .setAudience(overrides.audience ?? 'authenticated')
        .setIssuedAt()
        .setExpirationTime(overrides.expires ?? '1h')
        .sign(overrides.key ?? privateKey),
  };
}
