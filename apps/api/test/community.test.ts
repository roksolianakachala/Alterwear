import { randomUUID } from 'node:crypto';
import { addDays, kyivDate, type CostumeCard, type CostumeFit, type LookResult, type SavedLook } from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let costumeId: number;
let component: (slug: string) => number;
const from = addDays(kyivDate(), 10);
const to = addDays(from, 1);

async function as(userId: string = randomUUID()) {
  const auth = `Bearer ${await test.token(userId)}`;
  const send = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string) =>
    request(test.app.getHttpServer())[method](`/api/v1${path}`).set('Authorization', auth);
  return { userId, send };
}
const guest = () => request(test.app.getHttpServer());
const compose = async (body: object) =>
  (
    await guest()
      .post('/api/v1/looks/compose')
      .send({ costumeId, size: 'M', ...body })
      .expect(200)
  ).body as LookResult;

beforeAll(async () => {
  test = await startApp();
  const costumes = await test.db.select().from(t.costumes);
  costumeId = costumes.find(({ title }) => title === 'Королівська маскарадна сукня')!.id;
  const types = new Map((await test.db.select().from(t.componentTypes)).map((type) => [type.slug, type.id]));
  component = (slug) => types.get(slug)!;
});
afterEach(async () => {
  await test.db.execute(sql`truncate bookings, favorites, saved_looks cascade`);
  await test.db.update(t.inventoryItems).set({ condition: 'available' });
});
afterAll(() => test?.app.close());

describe('конструктор образів', () => {
  it('рахує ціну за вибраними кольорами', async () => {
    const plain = await compose({ from, to });
    expect(plain.problems).toEqual([]);
    const emerald = await compose({ from, to, choices: [{ componentId: component('gown-royal'), color: 'смарагдовий' }] });
    expect(emerald.problems).toEqual([]);
    expect(emerald.look!.items.map((item) => item.color)).toContain('смарагдовий');
    // Смарагдова сукня на 70 грн за добу дорожча, строк дві доби.
    expect(emerald.look!.price.total - plain.look!.price.total).toBe(14000);
  });

  it('пояснює несумісність і пропонує найближчий образ', async () => {
    const { problems, look, parts } = await compose({
      choices: [
        { componentId: component('gown-royal'), color: 'смарагдовий' },
        { componentId: component('velvet-cloak'), color: 'бордовий' },
      ],
    });
    expect(problems).toEqual(['Смарагдова сукня губиться поруч із бордовим']);
    const colorOf = (slug: string) => look!.choices.find(({ componentId }) => componentId === component(slug))!.color;
    // Сукня головна, тому лишається, а змінюється плащ.
    expect([colorOf('gown-royal'), colorOf('velvet-cloak')]).toEqual(['смарагдовий', 'чорний']);
    const cloak = parts.find((part) => part.componentId === component('velvet-cloak'))!;
    expect(cloak.options.find((option) => option.color === 'бордовий')!.conflict).toBeTruthy();
    expect(cloak.options.find((option) => option.color === 'чорний')!.conflict).toBeNull();
  });

  it('помічає зайняту річ, а запропонований образ можна забронювати', async () => {
    const choices = [{ componentId: component('gown-royal'), color: 'смарагдовий' }];
    const first = await compose({ from, to, choices });
    const client = await as();
    const book = (items: number[]) =>
      client.send('post', '/bookings').set('Idempotency-Key', randomUUID()).send({ costumeId, from, to, items });
    await book(first.look!.items.map((item) => item.id)).expect(200);

    const second = await compose({ from, to, choices });
    expect(second.problems).toEqual(['Королівська сукня, смарагдовий: зайнято на ці дати']);
    expect(second.look!.items.some((item) => item.color === 'смарагдовий')).toBe(false);
    await book(second.look!.items.map((item) => item.id)).expect(200);
  });

  it('зберігає образи лише для власника', async () => {
    const [owner, other] = [await as(), await as()];
    const choices = [{ componentId: component('crown'), color: 'срібний' }];
    await owner.send('post', '/me/looks').send({ costumeId, name: 'Бал', size: 'M', choices }).expect(204);
    const [look] = (await owner.send('get', '/me/looks').expect(200)).body as SavedLook[];
    expect(look).toMatchObject({ name: 'Бал', size: 'M', choices: [{ ...choices[0], name: 'Корона' }] });
    await other.send('delete', `/me/looks/${look!.id}`).expect(204);
    expect((await owner.send('get', '/me/looks')).body).toHaveLength(1);
    await owner.send('delete', `/me/looks/${look!.id}`).expect(204);
    expect((await owner.send('get', '/me/looks')).body).toEqual([]);
  });
});

describe('Smart Fit', () => {
  it('радить розмір за мірками й пояснює відхилення', async () => {
    const client = await as();
    const fit = async () => (await client.send('get', `/costumes/${costumeId}/fit`).expect(200)).body as CostumeFit;
    expect(await fit()).toEqual({ hasMeasurements: false, recommended: null, sizes: [] });

    await client.send('put', '/me/measurements').send({ height: 170, chest: 94, waist: 80, hips: 100 }).expect(200);
    const result = await fit();
    expect(result.recommended).toBe('M');
    expect(result.sizes.find(({ size }) => size === 'M')).toEqual({
      size: 'M',
      percent: 84,
      isWearable: true,
      notes: ['Талія на 2 см більше за розмір: може тиснути'],
    });
    expect(result.sizes.find(({ size }) => size === 'XS')!.isWearable).toBe(false);

    await client.send('delete', '/me/measurements').expect(204);
    expect((await fit()).hasMeasurements).toBe(false);
  });

  it('віддає таблицю розмірів без входу', async () => {
    const { body } = await guest().get('/api/v1/size-chart').expect(200);
    expect(body.map((row: { size: string }) => row.size)).toEqual(['XS', 'S', 'M', 'L', 'XL']);
  });
});

describe('обране', () => {
  it('додається двічі без помилки й прибирається', async () => {
    const client = await as();
    await client.send('put', `/me/favorites/${costumeId}`).expect(204);
    await client.send('put', `/me/favorites/${costumeId}`).expect(204);
    expect((await client.send('get', '/me/favorites')).body.map((card: CostumeCard) => card.id)).toEqual([costumeId]);
    await client.send('delete', `/me/favorites/${costumeId}`).expect(204);
    expect((await client.send('get', '/me/favorites')).body).toEqual([]);
    await client.send('put', '/me/favorites/999999').expect(404);
    await guest().get('/api/v1/me/favorites').expect(401);
  });
});

describe('відгуки', () => {
  it('можливі лише після повернення, а на сайті з’являються після перевірки', async () => {
    const manager = await as();
    await test.db.insert(t.profiles).values({ id: manager.userId, email: 'moderator@example.com', role: 'manager' });
    const client = await as();
    const { look } = await compose({ from, to });
    const { body: booking } = await client
      .send('post', '/bookings')
      .set('Idempotency-Key', randomUUID())
      .send({ costumeId, from, to, items: look!.items.map((item) => item.id) })
      .expect(200);
    const review = { rating: 4, text: 'Корона трохи важка' };
    await client.send('put', `/bookings/${booking.id}/review`).send(review).expect(409);

    await test.db.update(t.bookings).set({ status: 'returned', holdExpiresAt: null }).where(eq(t.bookings.id, booking.id));
    await client.send('put', `/bookings/${booking.id}/review`).send({ rating: 6 }).expect(400);
    await (await as()).send('put', `/bookings/${booking.id}/review`).send(review).expect(404);
    const saved = await client.send('put', `/bookings/${booking.id}/review`).send(review).expect(200);
    expect(saved.body.review).toEqual({ ...review, status: 'pending' });

    const published = async () => (await guest().get(`/api/v1/costumes/${costumeId}/reviews`).expect(200)).body;
    expect(await published()).toEqual([]);
    await client.send('get', '/manager/reviews').expect(403);
    const [waiting] = (await manager.send('get', '/manager/reviews').expect(200)).body;
    await manager.send('patch', `/manager/reviews/${waiting.id}`).send({ status: 'published' }).expect(204);
    expect(await published()).toMatchObject([{ ...review, author: 'Клієнт' }]);

    const best = (await guest().get('/api/v1/costumes?sort=rating').expect(200)).body.items[0] as CostumeCard;
    expect(best).toMatchObject({ id: costumeId, rating: 4, reviewCount: 1 });
    const popular = (await guest().get('/api/v1/costumes?sort=popular').expect(200)).body.items[0] as CostumeCard;
    expect(popular.id).toBe(costumeId);
  });
});
