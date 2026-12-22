import { randomUUID } from 'node:crypto';
import { addDays, kyivDate, type Booking, type Quote } from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { BookingService } from '../src/modules/booking/application/booking.service.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let costumeId: number;
let tuxedoId: number;
let vampireId: number;

const from = addDays(kyivDate(), 30);
const to = addDays(from, 2);

/** Космічна дослідниця: на розмір M є один скафандр і один шолом. */
const order = (changes: object = {}) => ({ costumeId, size: 'M', from, to, ...changes });

const as = async (userId: string) => {
  const auth = `Bearer ${await test.token(userId)}`;
  const http = () => request(test.app.getHttpServer());
  return {
    hold: (body: object = order(), key: string = randomUUID()) =>
      http().post('/api/v1/bookings').set('Authorization', auth).set('Idempotency-Key', key).send(body),
    confirm: (id: number) => http().post(`/api/v1/bookings/${id}/confirm`).set('Authorization', auth),
    status: (id: number, status: string) =>
      http().patch(`/api/v1/bookings/${id}/status`).set('Authorization', auth).send({ status }),
    get: (path = '') => http().get(`/api/v1/bookings${path}`).set('Authorization', auth),
  };
};
const quote = async (body: object = order()) =>
  (await request(test.app.getHttpServer()).post('/api/v1/bookings/quote').send(body).expect(200)).body as Quote;
const expireNow = (id: number) =>
  test.db.update(t.bookings).set({ holdExpiresAt: new Date(Date.now() - 1000) }).where(eq(t.bookings.id, id));
const count = async (table: 'bookings' | 'inventory_allocations' | 'outbox_events' | 'booking_status_history') =>
  (await test.db.execute<{ n: number }>(sql`select count(*)::int as n from ${sql.identifier(table)}`)).rows[0]!.n;

beforeAll(async () => {
  test = await startApp();
  const costumes = await test.db.select().from(t.costumes);
  const idOf = (title: string) => costumes.find((costume) => costume.title === title)!.id;
  costumeId = idOf('Космічна дослідниця');
  tuxedoId = idOf('Джентльмен у смокінгу');
  vampireId = idOf('Граф вампірів');
});
afterEach(() => test.db.execute(sql`truncate bookings, outbox_events cascade`));
afterAll(() => test?.app.close());

describe('резерв', () => {
  it('займає всі обов’язкові речі на 15 хвилин і фіксує ціну', async () => {
    const client = await as(randomUUID());
    const { body } = await client.hold().expect(200);
    expect(body).toMatchObject({ status: 'hold', startDate: from, endDate: to, totalPrice: 156750, deposit: 280000 });
    expect(body.items.map((item: { name: string }) => item.name)).toEqual(['Скафандр', 'Шолом скафандра']);
    expect(body.holdSecondsLeft).toBeGreaterThan(14 * 60);
    expect(body.holdSecondsLeft).toBeLessThanOrEqual(15 * 60);

    await test.db.update(t.costumes).set({ dailyPrice: 99900 }).where(eq(t.costumes.id, costumeId));
    expect((await client.get(`/${body.id}`)).body.totalPrice).toBe(156750);
    await test.db.update(t.costumes).set({ dailyPrice: 55000 }).where(eq(t.costumes.id, costumeId));
  });

  it('зі 100 одночасних запитів виконує рівно один', { timeout: 20_000 }, async () => {
    const clients = await Promise.all(Array.from({ length: 100 }, () => as(randomUUID())));
    const statuses = (await Promise.all(clients.map((client) => client.hold()))).map((response) => response.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(99);
    expect(await count('bookings')).toBe(1);
    expect(await count('inventory_allocations')).toBe(2);
    expect(await count('outbox_events')).toBe(1);
  });

  it('не дає взаємного блокування, коли костюми мають спільні речі', async () => {
    // Смокінг розміру M один, а потрібен він і джентльмену, і графу.
    const clients = await Promise.all(Array.from({ length: 30 }, () => as(randomUUID())));
    const responses = await Promise.all(
      clients.map((client, i) => client.hold(order({ costumeId: i % 2 ? tuxedoId : vampireId }))),
    );
    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(29);
  });

  it('на 10 однакових запитів з одним ключем створює одну бронь', async () => {
    const client = await as(randomUUID());
    const key = randomUUID();
    const responses = await Promise.all(Array.from({ length: 10 }, () => client.hold(order(), key)));
    expect(responses.map((response) => response.status)).toEqual(Array(10).fill(200));
    expect(new Set(responses.map((response) => response.body.id)).size).toBe(1);
    expect(await count('bookings')).toBe(1);
    await client.hold(order({ size: 'S' }), key).expect(409);
  });

  it('не дає одному клієнту зарезервувати все', async () => {
    const client = await as(randomUUID());
    for (const offset of [0, 10, 20]) {
      await client.hold(order({ from: addDays(from, offset), to: addDays(from, offset) })).expect(200);
    }
    await client.hold(order({ from: addDays(from, 30), to: addDays(from, 30) })).expect(409);
  });

  it('відхиляє неправильні запити', async () => {
    const client = await as(randomUUID());
    await client.hold(order(), 'not-a-uuid').expect(400);
    await client.hold(order({ from: addDays(kyivDate(), -1) })).expect(400);
    await client.hold(order({ to: addDays(from, 14) })).expect(400);
    await client.hold(order({ extras: [999999] })).expect(400);
    await client.hold(order({ costumeId: 999999 })).expect(404);
    await client.hold(order({ size: 'XL' })).expect(409);
    expect(await count('bookings')).toBe(0);
  });
});

describe('ціна й доступність', () => {
  it('додає вибрані деталі та знижку', async () => {
    const mask = await test.db.query.componentTypes.findFirst({ where: eq(t.componentTypes.slug, 'venetian-mask') });
    const { price } = await quote(order({ costumeId: tuxedoId, extras: [mask!.id] }));
    expect(price).toEqual({
      days: 3, costume: 120000, surcharge: 0, extras: 24000, discountPercent: 5, discount: 7200, total: 136800, deposit: 200000,
    });
  });

  it('для зайнятих дат пропонує найближчу вільну', async () => {
    await (await as(randomUUID())).hold().expect(200);
    // Оренда закінчується to, наступна доба йде на чищення.
    const nearestFrom = addDays(to, 2);
    expect(await quote()).toEqual({ price: null, nearestFrom });
    const { body } = await (await as(randomUUID())).hold().expect(409);
    expect(body.nearestFrom).toBe(nearestFrom);
  });

  it('показує зайняті дні в календарі', async () => {
    await (await as(randomUUID())).hold().expect(200);
    const { body } = await request(test.app.getHttpServer())
      .get(`/api/v1/costumes/${costumeId}/availability`)
      .query({ size: 'M', from: addDays(from, -5), to: addDays(to, 5) })
      .expect(200);
    const busy = body.days.filter((day: { status: string }) => day.status === 'busy').map((day: { date: string }) => day.date);
    expect(busy).toEqual([-1, 0, 1, 2, 3].map((offset) => addDays(from, offset)));
  });
});

describe('життя броні', () => {
  it('підтвердження клієнта одразу підтверджує бронь, повтор нічого не змінює', async () => {
    const client = await as(randomUUID());
    const { body } = await client.hold();
    expect((await client.confirm(body.id).expect(200)).body).toMatchObject({ status: 'confirmed', holdSecondsLeft: null });
    await client.confirm(body.id).expect(200);
    expect(await count('booking_status_history')).toBe(2);
  });

  it('прострочений резерв не підтверджується, а речі одразу вільні для іншого', async () => {
    const first = await as(randomUUID());
    const { body } = await first.hold();
    await expireNow(body.id);
    await first.confirm(body.id).expect(409);
    expect((await first.get(`/${body.id}`)).body.status).toBe('expired');
    await (await as(randomUUID())).hold().expect(200);
  });

  it('фонова задача знімає лише прострочені резерви', async () => {
    const client = await as(randomUUID());
    const old = (await client.hold()).body as Booking;
    const fresh = (await client.hold(order({ from: addDays(from, 20), to: addDays(from, 20) }))).body as Booking;
    await expireNow(old.id);
    expect(await test.app.get(BookingService).expireHolds()).toBe(1);
    const rows = await test.db.select().from(t.bookings).orderBy(t.bookings.id);
    expect(rows.map((row) => [row.id, row.status])).toEqual([[old.id, 'expired'], [fresh.id, 'hold']]);
  });

  it('скасування звільняє дати', async () => {
    const client = await as(randomUUID());
    const { body } = await client.hold();
    await client.confirm(body.id);
    await client.status(body.id, 'cancelled').expect(200);
    await client.status(body.id, 'confirmed').expect(409);
    await (await as(randomUUID())).hold().expect(200);
  });

  it('чужу бронь не видно й не можна змінити', async () => {
    const { body } = await (await as(randomUUID())).hold();
    const stranger = await as(randomUUID());
    await stranger.get(`/${body.id}`).expect(404);
    await stranger.confirm(body.id).expect(404);
    await stranger.status(body.id, 'cancelled').expect(404);
    expect((await stranger.get()).body).toEqual([]);
  });

  it('нестандартний випадок вирішує працівник, а не клієнт', async () => {
    const client = await as(randomUUID());
    const { body } = await client.hold();
    await test.db.insert(t.businessRules).values({ key: 'autoConfirm', value: false });
    expect((await client.confirm(body.id).expect(200)).body.status).toBe('pending');
    await test.db.delete(t.businessRules);
    await client.status(body.id, 'confirmed').expect(409);

    const managerId = randomUUID();
    await test.db.insert(t.profiles).values({ id: managerId, email: 'manager@example.com', role: 'manager' });
    const manager = await as(managerId);
    expect((await manager.status(body.id, 'confirmed').expect(200)).body.status).toBe('confirmed');
  });
});
