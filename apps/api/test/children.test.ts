import { randomUUID } from 'node:crypto';
import {
  addDays,
  CHILD_SIZES,
  DEFAULT_RULES,
  kyivDate,
  tailoringPrice,
  type CatalogPage,
  type CostumeDetails,
  type CostumeFit,
  type MatchingResult,
} from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { costumes } from '../src/db/seed-data.js';
import { seedChildren, seedDatabase } from '../src/db/seed-database.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
const from = addDays(kyivDate(), 20);
const to = addDays(kyivDate(), 21);
const child = { height: 118, chest: 60, waist: 55, hips: 64 };
const toddler = { height: 90, chest: 52, waist: 50, hips: 54 };

beforeAll(async () => {
  test = await startApp();
});
afterAll(() => test?.app.close());

const get = async <T>(path: string) => (await request(test.app.getHttpServer()).get(`/api/v1${path}`).expect(200)).body as T;
async function as(userId: string = randomUUID()) {
  const auth = `Bearer ${await test.token(userId)}`;
  return (method: 'get' | 'post' | 'put' | 'delete', path: string, body?: object) =>
    request(test.app.getHttpServer())
      [method](`/api/v1${path}`)
      .set('Authorization', auth)
      .set('Idempotency-Key', randomUUID())
      .send(body);
}
const childOf = async (title: string) => {
  const { items } = await get<CatalogPage>('/costumes?audience=child');
  return items.find((item) => item.title === `${title} (дитячий)`)!;
};

describe('дитячі костюми', () => {
  it('кожен дорослий костюм має дитячу версію у всіх дитячих розмірах і дешевшу', async () => {
    const adults = await get<CatalogPage>('/costumes?audience=adult&pageSize=48');
    const children = await get<CatalogPage>('/costumes?audience=child&pageSize=48');
    const together = await get<CatalogPage>('/costumes?pageSize=48');
    // У каталозі один запис на костюм.
    expect(together.items.map(({ id }) => id)).toEqual(adults.items.map(({ id }) => id));
    expect(adults.items.every(({ audience }) => audience === 'adult')).toBe(true);
    const seeded = adults.items.filter(({ title }) => costumes.some((costume) => costume.title === title));
    expect(seeded).toHaveLength(costumes.length);
    for (const { id, title, dailyPrice, deposit } of seeded) {
      const pair = children.items.find((item) => item.title === `${title} (дитячий)`)!;
      expect(pair.sizes).toEqual([...CHILD_SIZES]);
      expect(pair.dailyPrice).toBeLessThan(dailyPrice);
      expect(pair.deposit).toBeLessThan(deposit);
      expect((await get<CostumeDetails>(`/costumes/${id}`)).pairId).toBe(pair.id);
      expect((await get<CostumeDetails>(`/costumes/${pair.id}`)).pairId).toBe(id);
    }
  });

  it('шукає за дитячим розміром, а дорослих розмірів у дітей немає', async () => {
    expect((await get<CatalogPage>('/costumes?audience=child&size=116-122')).total).toBeGreaterThan(0);
    expect(
      (await get<CatalogPage>('/costumes?size=116-122')).items.every(({ sizes }) => !sizes.some((s) => s.includes('-'))),
    ).toBe(true);
  });

  it('повторний запуск нічого не додає', async () => {
    const count = async () =>
      (await test.db.execute(sql`select (select count(*) from costumes) as c, (select count(*) from inventory_items) as i`))
        .rows[0];
    const before = await count();
    await seedDatabase(test.db);
    await test.db.transaction(seedChildren);
    expect(await count()).toEqual(before);
  });

  it('дитяча бронь не займає дорослих речей', async () => {
    const send = await as();
    const costume = await childOf('Капітан піратів');
    const { body } = await send('post', '/bookings', {
      costumeId: costume.id,
      size: '116-122',
      from,
      to,
    });
    expect(body).toMatchObject({ size: '116-122' });
    const free = async (audience: string, size: string) =>
      (await get<CatalogPage>(`/costumes?audience=${audience}&size=${size}&from=${from}&to=${to}`)).items.some(({ title }) =>
        title.startsWith('Капітан піратів'),
      );
    expect(await free('adult', 'M')).toBe(true);
  });
});

describe('мірки дитини', () => {
  it('зберігаються окремо від власних, а розмір радять за ними', async () => {
    const send = await as();
    const own = { height: 170, chest: 94, waist: 74, hips: 100 };
    await send('put', '/me/measurements', own).expect(200);
    await send('put', '/me/measurements', toddler).expect(400);
    await send('put', '/me/measurements?audience=child', child).expect(200);
    expect((await send('get', '/me/measurements').expect(200)).body).toEqual({ measurements: own });
    expect((await send('get', '/me/measurements?audience=child').expect(200)).body).toEqual({ measurements: child });

    const costume = await childOf('Козацький старшина');
    const fit = (await send('get', `/costumes/${costume.id}/fit`).expect(200)).body as CostumeFit;
    expect(fit.recommended).toBe('116-122');
    expect(fit.sizes).toHaveLength(CHILD_SIZES.length);
    expect((await send('get', '/me/export').expect(200)).body).toMatchObject({ measurements: own, childMeasurements: child });
    await send('delete', '/me/measurements?audience=child').expect(204);
    expect((await send('get', '/me/measurements').expect(200)).body).toEqual({ measurements: own });
  });

  it('підбір для дитини пропонує лише дитяче', async () => {
    const post = (body: object, status = 200) =>
      request(test.app.getHttpServer())
        .post('/api/v1/matching')
        .send({ from, to, ...body })
        .expect(status);
    const { matches } = (await post({ audience: 'child', measurements: child })).body as MatchingResult;
    expect(matches.length).toBeGreaterThan(0);
    for (const match of matches) {
      expect(match.costume.title).toContain('(дитячий)');
      expect(match.items.every(({ size }) => ['116-122', 'ONE'].includes(size))).toBe(true);
    }
    await post({ measurements: toddler }, 400);
  });
});

describe('пошиття для дитини', () => {
  const order = {
    audience: 'child',
    title: 'Мала Мальвіна',
    description: 'Блакитна сукня з бантом для ранку',
    measurements: child,
    from,
    to,
  };
  const parts = [{ garment: 'dress', style: 'short', fabric: 'satin', color: 'блакитний' }] as const;

  it('дешевше за доросле, з дитячим розміром і без корсета', async () => {
    const send = await as();
    const { body } = await send('post', '/tailoring/orders', { ...order, parts }).expect(201);
    expect(body).toMatchObject({ audience: 'child', size: '116-122' });
    expect(body.sewingFee).toBe(tailoringPrice([...parts], DEFAULT_RULES, 'child').sewingFee);
    expect(body.sewingFee).toBeLessThan(tailoringPrice([...parts], DEFAULT_RULES).sewingFee);
    const corset = { garment: 'corset', style: 'laced', fabric: 'satin', color: 'білий' };
    await send('post', '/tailoring/orders', { ...order, title: 'Інша', parts: [...parts, corset] }).expect(400);
  });
});
