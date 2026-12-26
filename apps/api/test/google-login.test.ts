import { randomUUID } from 'node:crypto';
import type { Profile } from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
const email = 'Owner@example.com';
/** Так виглядають дані, які Supabase бере з Google. */
const google = { email, metadata: { full_name: 'Олена з Google', email_verified: true, iss: 'https://accounts.google.com' } };

const me = async (userId: string, identity: { email?: string; metadata?: object }) => {
  const auth = `Bearer ${await test.token(userId, identity)}`;
  return (await request(test.app.getHttpServer()).get('/api/v1/me').set('Authorization', auth).expect(200)).body as Profile;
};

beforeAll(async () => {
  test = await startApp();
});
beforeEach(() =>
  test.db
    .update(t.profiles)
    .set({ role: 'client' })
    .where(sql`role = 'admin'`),
);
afterAll(() => test?.app.close());

it('новий клієнт із Google отримує ім’я, але не роль із токена', async () => {
  const profile = await me(randomUUID(), { email: 'new@example.com', metadata: { full_name: 'Тарас', role: 'admin' } });
  expect(profile).toMatchObject({ email: 'new@example.com', fullName: 'Тарас', role: 'client' });
});

it('вхід через Google у наявний акаунт зберігає роль та ім’я', async () => {
  const id = randomUUID();
  expect((await me(id, { email, metadata: { full_name: 'Олена' } })).role).toBe('admin');
  // Supabase додає Google до того самого користувача, тому id не змінюється.
  expect(await me(id, google)).toMatchObject({ id, fullName: 'Олена', role: 'admin' });
  expect(await test.db.select().from(t.profiles).where(eq(t.profiles.id, id))).toHaveLength(1);
});

it('інший акаунт із поштою адміністратора не отримує його роль', async () => {
  await me(randomUUID(), { email });
  expect((await me(randomUUID(), google)).role).toBe('client');
});
