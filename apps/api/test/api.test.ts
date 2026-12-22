import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { CatalogPage } from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import type { Database } from '../src/db/client.js';
import * as t from '../src/db/schema.js';

const SUPABASE_URL = 'https://test.supabase.co';
const USER_ID = 'a3a1c1de-0000-4000-8000-000000000001';

// Налаштування мають бути задані до завантаження AppModule.
process.env.DATABASE_URL = inject('databaseUrl');
process.env.SUPABASE_URL = SUPABASE_URL;
process.env.LOG_LEVEL = 'silent';

let app: INestApplication;
let db: Database;
let privateKey: CryptoKey;

const token = (overrides: { issuer?: string; audience?: string; expires?: string; key?: CryptoKey } = {}) =>
  new SignJWT({ email: 'client@example.com', user_metadata: { full_name: 'Тестова Клієнтка', role: 'manager' } })
    .setProtectedHeader({ alg: 'ES256', kid: 'test' })
    .setSubject(USER_ID)
    .setIssuer(overrides.issuer ?? `${SUPABASE_URL}/auth/v1`)
    .setAudience(overrides.audience ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(overrides.expires ?? '1h')
    .sign(overrides.key ?? privateKey);

const get = (path: string) => request(app.getHttpServer()).get(`/api/v1${path}`);
const search = async (params: Record<string, string>) => {
  const response = await get('/costumes').query(params).expect(200);
  return response.body as CatalogPage;
};
const titles = (page: CatalogPage) => page.items.map((item) => item.title);

beforeAll(async () => {
  const keys = await generateKeyPair('ES256');
  privateKey = keys.privateKey;
  const jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(keys.publicKey)), kid: 'test', alg: 'ES256' }] });

  const { AppModule } = await import('../src/app.module.js');
  const { setupApp } = await import('../src/app.setup.js');
  const { TokenVerifier } = await import('../src/auth/token-verifier.js');
  const { DB } = await import('../src/db/database.module.js');

  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(TokenVerifier)
    .useValue(new TokenVerifier(SUPABASE_URL, jwks))
    .compile();
  app = module.createNestApplication();
  setupApp(app);
  await app.init();
  db = app.get(DB);
});

afterAll(() => app?.close());

describe('каталог', () => {
  it('повертає костюми сторінками без повторів', async () => {
    const first = await search({ pageSize: '5' });
    const second = await search({ pageSize: '5', page: '2' });
    expect(first.total).toBe(12);
    expect(new Set([...titles(first), ...titles(second)]).size).toBe(10);
  });

  it('знаходить костюм, коли в словах є помилки', async () => {
    expect(titles(await search({ q: 'маскардна сукна' }))[0]).toBe('Королівська маскарадна сукня');
    expect(titles(await search({ q: 'сукння' }))).toContain('Королівська маскарадна сукня');
    expect(titles(await search({ q: 'мотоцикл' }))).toEqual([]);
  });

  it('не виконує SQL із пошукового рядка', async () => {
    expect((await search({ q: "'; drop table costumes; --" })).total).toBe(0);
    expect((await search({})).total).toBe(12);
  });

  it('поєднує фільтри за темою, ціною та розміром', async () => {
    const page = await search({ theme: 'history', maxPrice: '44000', size: 'XL', sort: 'price-asc' });
    expect(titles(page)).toEqual(['Лицар Круглого столу', 'Козацький старшина']);
  });

  it('показує лише розміри, у яких є весь комплект', async () => {
    const { items } = await search({ q: 'Лісова ельфійка' });
    expect(items[0]!.sizes).toEqual(['XS', 'S', 'M']);
  });

  it('відхиляє неправильні фільтри', async () => {
    await get('/costumes').query({ from: '2027-01-10' }).expect(400);
    await get('/costumes').query({ from: '2027-01-10', to: '2027-01-09' }).expect(400);
    await get('/costumes').query({ from: '2027-01-10', to: '2027-02-10' }).expect(400);
    await get('/costumes').query({ size: 'XXXL' }).expect(400);
  });

  it('віддає сторінку костюма з комплектацією', async () => {
    const { items } = await search({ q: 'Капітан піратів' });
    const { body } = await get(`/costumes/${items[0]!.id}`).expect(200);
    expect(body.components.map((c: { name: string; required: boolean }) => [c.name, c.required])).toEqual([
      ['Піратський камзол', true],
      ['Трикутний капелюх', true],
      ['Бутафорська шабля', false],
    ]);
    await get('/costumes/999999').expect(404);
    await get('/costumes/abc').expect(400);
  });
});

describe('доступність на дати', () => {
  const helmetDates = { from: '2027-03-10', to: '2027-03-12' };

  /** Єдиний шолом скафандра зайнятий, тому недоступний увесь комплект. */
  const book = async (status: 'confirmed' | 'hold', holdExpiresAt: Date | null) => {
    await db.insert(t.profiles).values({ id: USER_ID, email: 'client@example.com' }).onConflictDoNothing();
    const [costume] = await db.select().from(t.costumes).where(eq(t.costumes.title, 'Космічна дослідниця'));
    const [helmet] = await db.select().from(t.inventoryItems).where(eq(t.inventoryItems.code, 'SH-001'));
    const [booking] = await db
      .insert(t.bookings)
      .values({
        customerId: USER_ID, costumeId: costume!.id, startDate: helmetDates.from, endDate: helmetDates.to,
        status, holdExpiresAt, totalPrice: 1, deposit: 1,
      })
      .returning();
    const allocation = {
      bookingId: booking!.id,
      inventoryItemId: helmet!.id,
      occupiedPeriod: sql`tstzrange('2027-03-10 00:00+02', '2027-03-14 00:00+02')`,
    };
    await db.insert(t.inventoryAllocations).values(allocation);
    return { booking: booking!, allocation };
  };
  const clear = async () => {
    await db.delete(t.inventoryAllocations);
    await db.delete(t.bookings);
  };
  const spaceIsFree = async (from: string, to: string) =>
    titles(await search({ q: 'Космічна', from, to })).includes('Космічна дослідниця');

  it('ховає комплект, якщо зайнята хоч одна річ, і враховує день на чищення', async () => {
    await book('confirmed', null);
    expect(await spaceIsFree('2027-03-11', '2027-03-11')).toBe(false);
    expect(await spaceIsFree('2027-03-13', '2027-03-15')).toBe(false);
    expect(await spaceIsFree('2027-03-14', '2027-03-15')).toBe(true);
    // Напередодні теж не можна: після тієї оренди не лишиться дня на чищення.
    expect(await spaceIsFree('2027-03-08', '2027-03-09')).toBe(false);
    expect(await spaceIsFree('2027-03-07', '2027-03-08')).toBe(true);
    await clear();
  });

  it('не зважає на резерв, строк якого минув', async () => {
    await book('hold', new Date(Date.now() - 1000));
    expect(await spaceIsFree(helmetDates.from, helmetDates.to)).toBe(true);
    await clear();
    await book('hold', new Date(Date.now() + 60_000));
    expect(await spaceIsFree(helmetDates.from, helmetDates.to)).toBe(false);
    await clear();
  });

  it('база сама забороняє подвійне бронювання', async () => {
    const { allocation } = await book('confirmed', null);
    await expect(db.insert(t.inventoryAllocations).values(allocation)).rejects.toMatchObject({
      cause: { code: '23P01', constraint: 'prevent_double_booking' },
    });
    await clear();
  });
});

describe('вхід', () => {
  const me = (value?: string) => (value ? get('/me').set('Authorization', `Bearer ${value}`) : get('/me'));

  it('не пускає без правильного токена', async () => {
    const stranger = await generateKeyPair('ES256');
    await me().expect(401);
    await me('not-a-token').expect(401);
    await me(await token({ key: stranger.privateKey })).expect(401);
    await me(await token({ issuer: 'https://evil.example/auth/v1' })).expect(401);
    await me(await token({ audience: 'anon' })).expect(401);
    await me(await token({ expires: '-1m' })).expect(401);
  });

  it('створює профіль клієнта і не довіряє ролі з токена', async () => {
    const { body } = await me(await token()).expect(200);
    expect(body).toMatchObject({ id: USER_ID, email: 'client@example.com', role: 'client' });
  });

  it('зберігає мірки й перевіряє межі', async () => {
    const auth = `Bearer ${await token()}`;
    const put = (body: object) =>
      request(app.getHttpServer()).put('/api/v1/me/measurements').set('Authorization', auth).send(body);
    const values = { height: 168, chest: 90, waist: 70, hips: 96 };
    await put({ ...values, waist: 5 }).expect(400);
    await put(values).expect(200);
    await put({ ...values, waist: 72 }).expect(200);
    const { body } = await get('/me/measurements').set('Authorization', auth).expect(200);
    expect(body).toEqual({ measurements: { ...values, waist: 72 } });
  });
});

describe('стан сервера', () => {
  it('відповідає на перевірки та має документацію', async () => {
    await request(app.getHttpServer()).get('/health/live').expect(200);
    await request(app.getHttpServer()).get('/health/ready').expect(200);
    const { body } = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    expect(Object.keys(body.paths)).toContain('/api/v1/costumes');
  });
});
