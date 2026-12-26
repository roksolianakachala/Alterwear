import { randomUUID } from 'node:crypto';
import {
  addDays,
  kyivDate,
  slotClashes,
  type Availability,
  type Booking,
  type ManagerBookingDetails,
  type MixCheck,
  type MixPart,
  type SavedLook,
  type Wardrobe,
} from '@alterwear/shared';
import { and, eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let admin: Awaited<ReturnType<typeof as>>;
let wardrobe: Wardrobe;
const today = kyivDate();
const soon = addDays(today, 3);

async function as(userId: string = randomUUID()) {
  const auth = `Bearer ${await test.token(userId)}`;
  const send = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, body?: object) =>
    request(test.app.getHttpServer())[method](`/api/v1${path}`).set('Authorization', auth).send(body);
  const hold = (body: object) => send('post', '/bookings', body).set('Idempotency-Key', randomUUID());
  return { send, hold };
}
const ask = (path: string, body: object) => request(test.app.getHttpServer()).post(`/api/v1/mixes/${path}`).send(body);
const find = (slug: string) => wardrobe.find((item) => item.slug === slug)!;
const part = (slug: string, color: string, size: string = 'ONE') =>
  ({ componentId: find(slug).componentId, color, size }) as MixPart;
const check = async (parts: MixPart[], from?: string, to = from) =>
  (await ask('check', { parts, from, to }).expect(200)).body as MixCheck;
const details = async (id: number) =>
  (await admin.send('get', `/manager/bookings/${id}`).expect(200)).body as ManagerBookingDetails;

/** Піратський камзол, корона королеви й плащ доміно. */
const pirateQueen = () => [part('pirate-coat', 'синій', 'M'), part('crown', 'золотий'), part('domino-robe', 'чорний', 'L')];

async function book(parts: MixPart[], from = soon, to = from) {
  const client = await as();
  const { items } = await check(parts, from, to);
  const held = (await client.hold({ lookName: 'Піратська королева', items: items!.map(({ id }) => id), from, to }).expect(200))
    .body as Booking;
  const booking = (await client.send('post', `/bookings/${held.id}/confirm`).expect(200)).body as Booking;
  return { client, id: held.id, booking };
}

beforeAll(async () => {
  test = await startApp();
  const id = randomUUID();
  await test.db.insert(t.profiles).values({ id, email: 'boss@example.com', role: 'admin' });
  admin = await as(id);
  wardrobe = (await request(test.app.getHttpServer()).get('/api/v1/wardrobe').expect(200)).body as Wardrobe;
});
afterEach(async () => {
  await test.db.execute(sql`truncate bookings, saved_looks, outbox_events cascade`);
  await test.db.update(t.inventoryItems).set({ condition: 'available' });
});
afterAll(() => test?.app.close());

describe('гардероб', () => {
  it('показує речі з усіх костюмів із власною ціною й заставою', async () => {
    const coat = find('pirate-coat');
    expect(coat).toMatchObject({ slot: 'top', name: 'Піратський камзол' });
    expect(coat.costumes.length).toBeGreaterThan(0);
    expect(coat.options).toContainEqual({ color: 'синій', size: 'M', dailyPrice: 32000, deposit: 112000 });
    // Кожен вид речей має місце, інакше його не вдягнути.
    const types = await test.db.select().from(t.componentTypes);
    expect(types.filter(({ slot }) => slot === null)).toEqual([]);
  });

  it('дитячі й дорослі речі окремо', async () => {
    const { body } = await request(test.app.getHttpServer()).get('/api/v1/wardrobe?audience=child').expect(200);
    expect((body as Wardrobe).every(({ slug }) => slug.startsWith('child-'))).toBe(true);
    expect(wardrobe.some(({ slug }) => slug.startsWith('child-'))).toBe(false);
    expect(body).toHaveLength(wardrobe.length);
  });
});

describe('сумісність', () => {
  it('одне місце займає одна річ, а сукню не поєднати зі штанами', () => {
    const worn = (name: string, slot: 'head' | 'body' | 'bottom' | 'shoulders') => ({ name, slot });
    expect(slotClashes([worn('Корона', 'head'), worn('Плащ', 'shoulders'), worn('Сукня', 'body')])).toEqual([]);
    expect(slotClashes([worn('Корона', 'head'), worn('Капелюх', 'head')])[0]).toContain('на голову');
    expect(slotClashes([worn('Сукня', 'body'), worn('Шаровари', 'bottom')])[0]).toContain('цілком');
  });

  it('несумісні речі сервер пояснює й не бронює', async () => {
    const parts = [part('crown', 'золотий'), part('tricorn', 'чорний')];
    const result = await check(parts, soon);
    expect(result.items).toBeNull();
    expect(result.clashes).toHaveLength(1);

    const items = await test.db.select().from(t.inventoryItems);
    const idOf = (code: string) => items.find((item) => item.code === code)!.id;
    const client = await as();
    const order = { from: soon, to: soon, lookName: 'Два капелюхи' };
    const { body } = await client.hold({ ...order, items: [idOf('C-001'), idOf('T-001')] }).expect(400);
    expect(body.message).toContain('займають одне місце');
    await client.hold({ ...order, items: [idOf('C-001'), idOf('PK-001')] }).expect(400);
    await client.hold({ ...order, items: [idOf('C-001'), idOf('C-001')] }).expect(400);
    await client.hold({ ...order, items: [999_999] }).expect(400);
    await client.hold(order).expect(400);
  });

  it('незвичні кольори лише радить, а не забороняє', async () => {
    const result = await check([part('crown', 'срібний'), part('venetian-mask', 'золотий')], soon);
    expect(result.tips).toHaveLength(1);
    expect(result.items).toHaveLength(2);
  });
});

describe('ціна', () => {
  it('складається з цін і застав кожної речі, знижка за строк діє', async () => {
    const day = await check(pirateQueen());
    expect(day.parts.map(({ dailyPrice }) => dailyPrice)).toEqual([32000, 14000, 22000]);
    expect(day.price).toMatchObject({ days: 1, total: 68000, deposit: 112000 + 49000 + 77000 });
    const week = await check(pirateQueen(), soon, addDays(soon, 6));
    expect(week.price).toMatchObject({ days: 7, discountPercent: 15, total: Math.round(68000 * 7 * 0.85) });
  });

  it('адміністратор змінює ціну й заставу речі, а стара бронь лишається зі своїми', async () => {
    const { client, id } = await book(pirateQueen());
    const [crown] = await test.db.select().from(t.inventoryItems).where(eq(t.inventoryItems.code, 'C-001'));
    const change = { name: crown!.name, color: crown!.color, size: crown!.size };
    await admin.send('put', `/admin/items/${crown!.id}`, { ...change, dailyPrice: 20000 }).expect(400);
    await admin.send('put', `/admin/items/${crown!.id}`, { ...change, dailyPrice: 10000, deposit: 30000 }).expect(204);
    expect((await check([part('crown', 'золотий')])).price).toMatchObject({ total: 10000, deposit: 30000 });

    const booking = (await client.send('get', `/bookings/${id}`)).body as Booking;
    expect(booking.items.map(({ dailyPrice }) => dailyPrice).sort()).toEqual([14000, 22000, 32000]);
    expect(booking).toMatchObject({ totalPrice: 68000, deposit: 238000 });
    await admin
      .send('put', `/admin/items/${crown!.id}`, { ...change, dailyPrice: crown!.dailyPrice, deposit: crown!.deposit })
      .expect(204);
  });
});

describe('бронь власного образу', () => {
  it('резервує всі речі разом, а готовий костюм із тією ж річчю бачить її зайнятою', async () => {
    const { booking } = await book([part('spacesuit', 'білий', 'M'), part('crown', 'золотий')]);
    expect(booking).toMatchObject({ status: 'confirmed', costume: { id: null, title: 'Піратська королева' }, size: 'M' });
    expect(booking.items).toHaveLength(2);

    const [space] = await test.db.select().from(t.costumes).where(eq(t.costumes.title, 'Космічна дослідниця'));
    const { body } = await request(test.app.getHttpServer())
      .get(`/api/v1/costumes/${space!.id}/availability?size=M&from=${soon}&to=${soon}`)
      .expect(200);
    expect((body as Availability).days[0]!.status).toBe('busy');
    const other = await as();
    await other.hold({ costumeId: space!.id, size: 'M', from: soon, to: soon }).expect(409);
  });

  it('готовий костюм займає річ для власного образу, а календар називає її', async () => {
    const [space] = await test.db.select().from(t.costumes).where(eq(t.costumes.title, 'Космічна дослідниця'));
    const client = await as();
    await client.hold({ costumeId: space!.id, size: 'M', from: soon, to: soon }).expect(200);

    const parts = [part('spacesuit', 'білий', 'M'), part('crown', 'золотий')];
    const { body } = await ask('availability', { parts, from: today, to: addDays(today, 10) }).expect(200);
    const { days, parts: states } = body as Availability;
    expect(days.find(({ date }) => date === soon)!.status).toBe('busy');
    expect(days.at(-1)!.status).toBe('free');
    expect(states.find(({ name }) => name === 'Скафандр')!.busyDates).toContain(soon);
    expect(states.find(({ name }) => name === 'Корона')!.busyDates).toEqual([]);

    const result = await check(parts, soon);
    expect(result).toMatchObject({ status: 'busy', items: null });
    expect(result.parts.map(({ status }) => status)).toEqual(['busy', 'free']);
    expect(result.parts[0]!.note).toBe('Зайнято, вільний розмір: S, L');
    expect(result.nearest).toHaveLength(3);
    // Радить сусідній розмір і схожу річ з іншого костюма, корону не чіпає.
    expect(result.variants.map(({ changes }) => changes.length)).toEqual([1, 1]);
    expect(result.variants[0]!.changes[0]).toBe('Скафандр: розмір L замість M');
    for (const variant of result.variants) expect((await check(variant.parts, soon)).status).toBe('free');
  });

  it('пропонує інший колір, якщо зайнято лише вибраний', async () => {
    const parts = [part('pirate-coat', 'синій', 'M')];
    await book(parts);
    const result = await check(parts, soon);
    expect(result.status).toBe('alternative');
    expect(result.parts[0]!.note).toBe('Є в іншому кольорі: червоний');
    expect(result.variants[0]!.changes).toEqual(['Піратський камзол: червоний замість синій']);
  });

  it('з одночасних бронювань однієї речі вдається рівно одне', async () => {
    const { items } = await check(pirateQueen(), soon);
    const clients = await Promise.all(Array.from({ length: 6 }, () => as()));
    const order = { lookName: 'Гонка', items: items!.map(({ id }) => id), from: soon, to: soon };
    const responses = await Promise.all(clients.map((client) => client.hold(order)));
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409, 409, 409, 409, 409]);
    // Програли всі речі разом, а не частина образу.
    const rows = await test.db.select().from(t.inventoryAllocations);
    expect(rows).toHaveLength(3);
    expect(responses.find(({ status }) => status === 409)!.body.nearestFrom).toMatch(/^\d{4}-/);
  });

  it('скасування звільняє всі речі', async () => {
    const { client, id } = await book(pirateQueen(), addDays(today, 20));
    await client.send('patch', `/bookings/${id}/status`, { status: 'cancelled' }).expect(200);
    expect((await check(pirateQueen(), addDays(today, 20))).status).toBe('free');
  });

  it('проходить видачу, оплату й повернення, а пошкоджену річ відправляє в ремонт', async () => {
    const { id, booking } = await book(pirateQueen(), today);
    const seen = await details(id);
    expect(seen.costume).toEqual({ id: null, title: 'Піратська королева', imageUrl: null });
    await admin.send('post', `/bookings/${id}/payments`, { method: 'cash' }).expect(200);
    await admin.send('post', `/bookings/${id}/issue`, { codes: booking.items.map(({ code }) => code) }).expect(200);
    const [torn, ...rest] = booking.items;
    const report = [
      { itemId: torn!.id, state: 'damaged', note: 'Порвано рукав', charge: 20000 },
      ...rest.map((item) => ({ itemId: item.id, state: 'ok' })),
    ];
    const { body } = await admin.send('post', `/bookings/${id}/return`, { items: report }).expect(200);
    expect(body).toMatchObject({ status: 'returned', settlement: { refund: booking.deposit - 20000 } });

    const month = today.slice(0, 7);
    expect((await admin.send('get', `/manager/cash?month=${month}`).expect(200)).body.rent.cash).toBe(68000);
    const calendar = (await admin.send('get', `/manager/calendar?month=${month}`).expect(200)).body;
    expect(calendar).toMatchObject([{ costumeId: null, title: 'Власні образи' }]);
    await admin.send('get', '/manager/analytics').expect(200);
    await admin.send('get', '/me/export').expect(200);
  });

  it('зламану річ міняє на таку саму, ціна клієнта не зростає', async () => {
    const { client, id } = await book(pirateQueen());
    const crown = await test.db
      .select()
      .from(t.inventoryItems)
      .where(and(eq(t.inventoryItems.code, 'C-001')));
    const { body: options } = await admin.send('get', `/bookings/${id}/items/${crown[0]!.id}/replacements`).expect(200);
    expect(options[0]).toMatchObject({ code: 'C-001B', priceDiff: 0 });
    const { body: silver } = { body: options.find(({ color }: { color: string }) => color === 'срібний') };
    expect(silver.priceDiff).toBe(-2000);
    await admin.send('get', `/bookings/${id}/alternatives`).expect(200, []);
    expect((await client.send('get', `/bookings/${id}/extension`).expect(200)).body[0].extraPrice).toBe(68000);
  });
});

describe('збережені образи', () => {
  it('новий зберігає розмір кожної речі, а старий відкривається разом із ним', async () => {
    const client = await as();
    const [dress] = await test.db.select().from(t.costumes).where(eq(t.costumes.title, 'Королівська маскарадна сукня'));
    const old = {
      costumeId: dress!.id,
      name: 'Старий',
      size: 'M',
      choices: [{ componentId: find('crown').componentId, color: 'золотий' }],
    };
    await client.send('post', '/me/looks', old).expect(204);
    await client.send('post', '/me/looks', { name: 'Піратська королева', parts: pirateQueen() }).expect(204);
    const { body } = await client.send('get', '/me/looks').expect(200);
    const [mix, costume] = body as SavedLook[];
    expect(mix).toMatchObject({ name: 'Піратська королева', costume: null, size: null, audience: 'adult' });
    expect(mix!.choices.map(({ size }) => size)).toEqual(['M', 'ONE', 'L']);
    expect(costume).toMatchObject({ name: 'Старий', size: 'M', costume: { id: dress!.id } });
  });
});
