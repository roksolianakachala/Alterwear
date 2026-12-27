import { randomUUID } from 'node:crypto';
import {
  addDays,
  kyivDate,
  type Analytics,
  type Calendar,
  type Cash,
  type InventoryPage,
  type ManagerBookingDetails,
  type ManagerBookingsPage,
  type ReplacementOption,
} from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let costumeId: number;
let manager: Awaited<ReturnType<typeof as>>;
const today = kyivDate();

async function as(userId: string) {
  const auth = `Bearer ${await test.token(userId)}`;
  const http = () => request(test.app.getHttpServer());
  return {
    get: (path: string) => http().get(`/api/v1${path}`).set('Authorization', auth),
    post: (path: string, body: object = {}) => http().post(`/api/v1${path}`).set('Authorization', auth).send(body),
    patch: (path: string, body: object) => http().patch(`/api/v1${path}`).set('Authorization', auth).send(body),
    hold: (body: object) =>
      http().post('/api/v1/bookings').set('Authorization', auth).set('Idempotency-Key', randomUUID()).send(body),
  };
}

/** Королівська сукня: на розмір M є дві сукні різного кольору. */
async function booked(from = today, to = today, status: 'pending' | 'confirmed' = 'confirmed') {
  const client = await as(randomUUID());
  const { body } = await client.hold({ costumeId, size: 'M', from, to }).expect(200);
  if (status === 'pending') await test.db.insert(t.businessRules).values({ key: 'autoConfirm', value: false });
  expect((await client.post(`/bookings/${body.id}/confirm`).expect(200)).body.status).toBe(status);
  await test.db.delete(t.businessRules);
  return { client, id: body.id as number, items: body.items as { id: number; name: string; size: string }[] };
}
const details = async (id: number) => (await manager.get(`/manager/bookings/${id}`).expect(200)).body as ManagerBookingDetails;
const issue = async (id: number, status = 200) =>
  manager.post(`/bookings/${id}/issue`, { codes: (await details(id)).items.map(({ code }) => code) }).expect(status);
const allOk = (items: { id: number }[]) => items.map(({ id }) => ({ itemId: id, state: 'ok' }));
/** Ніби костюм мали повернути два дні тому. */
const makeOverdue = async (id: number) => {
  await test.db
    .update(t.bookings)
    .set({ startDate: addDays(today, -4), endDate: addDays(today, -2) })
    .where(eq(t.bookings.id, id));
  await test.db.execute(sql`
    update inventory_allocations set occupied_period = tstzrange(now() - interval '4 days', now() - interval '1 hour')
    where booking_id = ${id}`);
};

beforeAll(async () => {
  test = await startApp();
  const costumes = await test.db.select().from(t.costumes);
  costumeId = costumes.find(({ title }) => title === 'Королівська маскарадна сукня')!.id;
  const id = randomUUID();
  await test.db.insert(t.profiles).values({ id, email: 'manager@example.com', role: 'manager' });
  manager = await as(id);
});
afterEach(async () => {
  await test.db.execute(sql`truncate bookings, outbox_events cascade`);
  await test.db.update(t.inventoryItems).set({ condition: 'available' });
});
afterAll(() => test?.app.close());

describe('доступ до кабінету', () => {
  it('закритий для клієнта й гостя', async () => {
    const client = await as(randomUUID());
    for (const path of ['/manager/bookings', '/manager/items', '/manager/analytics']) {
      await client.get(path).expect(403);
      await request(test.app.getHttpServer()).get(`/api/v1${path}`).expect(401);
    }
    const { id, client: owner } = await booked();
    await owner.post(`/bookings/${id}/issue`).expect(403);
    await owner.post(`/bookings/${id}/return`, { items: [{ itemId: 1, state: 'ok' }] }).expect(403);
  });

  it('показує броні за вкладками й шукає клієнта', async () => {
    const { id } = await booked(today, today, 'pending');
    const page = (await manager.get('/manager/bookings').query({ tab: 'pending' }).expect(200)).body as ManagerBookingsPage;
    expect(page.items.map((item) => item.id)).toEqual([id]);
    expect(page.counts).toEqual({ pending: 1, confirmed: 0, issued: 0, closed: 0 });
    const email = page.items[0]!.customer.email;
    const find = async (q: string) => (await manager.get('/manager/bookings').query({ q, tab: 'pending' })).body.total;
    expect([await find(email.slice(0, 8)), await find(`№${id}`), await find('%'), await find('немає')]).toEqual([1, 1, 0, 0]);
  });
});

describe('видача', () => {
  it('дозволена лише для підтвердженої броні й лише у строк оренди', async () => {
    const pending = await booked(today, today, 'pending');
    await issue(pending.id, 409);
    const early = await booked(addDays(today, 10), addDays(today, 10));
    await issue(early.id, 409);

    await manager.patch(`/bookings/${pending.id}/status`, { status: 'confirmed' }).expect(200);
    const { body } = await issue(pending.id);
    expect(body.status).toBe('issued');
    expect(body.history.map((entry: { status: string }) => entry.status)).toEqual(['hold', 'pending', 'confirmed', 'issued']);
    await pending.client.patch(`/bookings/${pending.id}/status`, { status: 'cancelled' }).expect(409);
  });

  it('не дає видати несправну річ і показує, яка саме', async () => {
    const { id, items } = await booked();
    await manager.patch(`/manager/items/${items[0]!.id}`, { condition: 'repair' }).expect(200);
    expect((await details(id)).problems).toEqual([{ itemId: items[0]!.id, problem: 'repair' }]);
    const { body } = await issue(id, 409);
    expect(body.message).toContain(items[0]!.name);
  });
});

describe('повернення', () => {
  it('пошкоджену річ відправляє на ремонт і рахує залишок застави', async () => {
    const { client, id, items } = await booked();
    await issue(id);
    const [dress, ...rest] = items;
    const report = [{ itemId: dress!.id, state: 'damaged', note: 'Надірвано поділ', charge: 30000 }, ...allOk(rest)];

    await manager.post(`/bookings/${id}/return`, { items: allOk(rest) }).expect(400);
    await manager.post(`/bookings/${id}/return`, { items: report, lateFee: 100 }).expect(400);
    await manager.post(`/bookings/${id}/return`, { items: [{ ...report[0], charge: 99_999_999 }, ...allOk(rest)] }).expect(400);
    const { body } = await manager.post(`/bookings/${id}/return`, { items: report }).expect(200);
    expect(body.status).toBe('returned');
    await manager.post(`/bookings/${id}/return`, { items: report }).expect(409);

    const seen = (await client.get(`/bookings/${id}`)).body;
    expect(seen.settlement).toEqual({
      lateDays: 0,
      lateFee: 0,
      damages: [{ itemId: dress!.id, state: 'damaged', note: 'Надірвано поділ', charge: 30000 }],
      refund: seen.deposit - 30000,
    });
    const stock = (await manager.get('/manager/items').query({ state: 'repair' })).body as InventoryPage;
    expect(stock.items.map((item) => [item.id, item.note])).toEqual([[dress!.id, 'Надірвано поділ']]);
    const cleaning = (await manager.get('/manager/items').query({ state: 'cleaning' })).body as InventoryPage;
    expect(cleaning.total).toBe(rest.length);
  });

  it('раніше повернення звільняє решту днів', async () => {
    const { id, items } = await booked(today, addDays(today, 6));
    const order = { costumeId, items: items.map((item) => item.id), from: addDays(today, 3), to: addDays(today, 3) };
    const next = await as(randomUUID());
    await next.hold(order).expect(409);
    await issue(id);
    await manager.post(`/bookings/${id}/return`, { items: allOk(items) }).expect(200);
    await next.hold(order).expect(200);
  });

  it('неповернену річ не можна забронювати чи видати іншому', async () => {
    const late = await booked();
    await issue(late.id);
    const items = late.items.map((item) => item.id);
    const next = await as(randomUUID());
    const { body: following } = await next.hold({ costumeId, items, from: addDays(today, 5), to: addDays(today, 5) }).expect(200);
    await next.post(`/bookings/${following.id}/confirm`).expect(200);

    await makeOverdue(late.id);
    await (await as(randomUUID())).hold({ costumeId, items, from: addDays(today, 20), to: addDays(today, 20) }).expect(409);
    const booking = await details(following.id);
    expect(booking.problems.map(({ problem }) => problem)).toEqual(items.map(() => 'overdue'));
    expect((await details(late.id)).daysOverdue).toBe(2);

    const { body } = await manager.post(`/bookings/${late.id}/return`, { items: allOk(late.items), lateFee: 5000 }).expect(200);
    expect(body.settlement).toMatchObject({ lateDays: 2, lateFee: 5000, refund: body.deposit - 5000 });
    expect((await details(following.id)).problems).toEqual([]);
  });

  it('пізнє повернення не заходить на наступну бронь', async () => {
    const late = await booked();
    await issue(late.id);
    const items = late.items.map((item) => item.id);
    await makeOverdue(late.id);
    await test.db.execute(sql`update bookings set end_date = ${addDays(today, -1)} where id = ${late.id}`);
    // Наступна бронь уже починається сьогодні.
    const customer = randomUUID();
    await test.db.insert(t.profiles).values({ id: customer, email: 'next@example.com' });
    const [row] = await test.db
      .insert(t.bookings)
      .values({
        customerId: customer,
        costumeId,
        startDate: today,
        endDate: today,
        status: 'confirmed',
        totalPrice: 1,
        deposit: 1,
      })
      .returning();
    await test.db.execute(sql`
      insert into inventory_allocations (booking_id, inventory_item_id, occupied_period)
      values (${row!.id}, ${items[0]}, tstzrange(now() + interval '1 minute', now() + interval '2 days'))`);
    await manager.post(`/bookings/${late.id}/return`, { items: allOk(late.items) }).expect(200);
  });
});

describe('заміна деталі', () => {
  const options = async (id: number, itemId: number) =>
    (await manager.get(`/bookings/${id}/items/${itemId}/replacements`).expect(200)).body as ReplacementOption[];

  it('пропонує й речі, які вже здавали раніше', async () => {
    const { id, items } = await booked();
    const dress = items.find((item) => item.name === 'Королівська сукня')!;
    const before = await options(id, dress.id);
    const past = await booked(addDays(today, 10), addDays(today, 10));
    await test.db.execute(sql`
      update inventory_allocations
      set inventory_item_id = ${before[0]!.id}, occupied_period = tstzrange(now() - interval '20 days', now() - interval '18 days')
      where booking_id = ${past.id} and inventory_item_id = ${dress.id}`);
    expect((await options(id, dress.id)).map((option) => option.id)).toEqual(before.map((option) => option.id));
  });

  it('відбувається лише після згоди клієнта', async () => {
    const { client, id, items } = await booked();
    const dress = items.find((item) => item.name === 'Королівська сукня')!;
    const [best] = await options(id, dress.id);
    expect(best).toMatchObject({ isSameSize: true, size: 'M', conflict: null });
    const crown = (await test.db.select().from(t.inventoryItems)).find((item) => item.code === 'C-001')!;

    const propose = (newItemId: number) =>
      manager.post(`/bookings/${id}/replacements`, { oldItemId: dress.id, newItemId, reason: 'Сукня в ремонті' });
    await propose(crown.id).expect(400);
    const { body } = await propose(best!.id).expect(200);
    const replacement = body.replacements[0];
    expect(replacement).toMatchObject({ status: 'pending', oldItem: { id: dress.id }, newItem: { id: best!.id } });
    expect(body.items.map((item: { id: number }) => item.id)).toContain(dress.id);

    const decide = (who: typeof client, status: string) => who.patch(`/replacements/${replacement.id}`, { status });
    await decide(await as(randomUUID()), 'accepted').expect(404);
    await decide(manager, 'accepted').expect(409);
    await decide(client, 'cancelled').expect(409);
    const accepted = (await decide(client, 'accepted').expect(200)).body;
    const ids = accepted.items.map((item: { id: number }) => item.id);
    expect(ids).toContain(best!.id);
    expect(ids).not.toContain(dress.id);
    expect(accepted.size).toBe('M');
    await decide(client, 'declined').expect(409);

    // Стара річ вільна, тож її знову можна запропонувати.
    expect((await options(id, best!.id)).some((option) => option.id === dress.id)).toBe(true);
  });

  it('нова річ іншого розміру прибирає спільний розмір, а відмова нічого не змінює', async () => {
    const { client, id, items } = await booked();
    const dress = items.find((item) => item.name === 'Королівська сукня')!;
    const other = (await options(id, dress.id)).find((option) => !option.isSameSize)!;
    const propose = async () =>
      (
        await manager
          .post(`/bookings/${id}/replacements`, { oldItemId: dress.id, newItemId: other.id, reason: 'Інший розмір' })
          .expect(200)
      ).body.replacements[0].id as number;

    const declined = (await client.patch(`/replacements/${await propose()}`, { status: 'declined' }).expect(200)).body;
    expect(declined.items.map((item: { id: number }) => item.id)).toContain(dress.id);
    const accepted = (await client.patch(`/replacements/${await propose()}`, { status: 'accepted' }).expect(200)).body;
    expect(accepted.size).toBe(other.size);
  });

  it('якщо річ устигли зайняти, згода нічого не ламає; прострочений резерв не заважає', async () => {
    const { client, id, items } = await booked();
    const dress = items.find((item) => item.name === 'Королівська сукня')!;
    const [best] = await options(id, dress.id);
    const { body } = await manager
      .post(`/bookings/${id}/replacements`, { oldItemId: dress.id, newItemId: best!.id, reason: 'Сукня в ремонті' })
      .expect(200);
    const path = `/replacements/${body.replacements[0].id}`;

    const rival = await as(randomUUID());
    // Решта вільних речей із сукнею не поєднується, тому суперник називає їх сам.
    const others = await Promise.all(items.filter(({ id }) => id !== dress.id).map((item) => options(id, item.id)));
    const chosen = [best!.id, ...others.map(([option]) => option!.id)];
    const { body: hold } = await rival.hold({ costumeId, items: chosen, from: today, to: today }).expect(200);
    await client.patch(path, { status: 'accepted' }).expect(409);
    expect((await details(id)).items.map((item) => item.id)).toContain(dress.id);

    await test.db
      .update(t.bookings)
      .set({ holdExpiresAt: new Date(Date.now() - 1000) })
      .where(eq(t.bookings.id, hold.id));
    await client.patch(path, { status: 'accepted' }).expect(200);
  });

  it('скасування броні закриває пропозицію', async () => {
    const { client, id, items } = await booked(addDays(today, 3), addDays(today, 3));
    const [best] = await options(id, items[0]!.id);
    await manager
      .post(`/bookings/${id}/replacements`, { oldItemId: items[0]!.id, newItemId: best!.id, reason: 'Причина' })
      .expect(200);
    const { body } = await client.patch(`/bookings/${id}/status`, { status: 'cancelled' }).expect(200);
    expect(body.replacements[0].status).toBe('cancelled');
  });
});

describe('інший костюм', () => {
  it('менеджер радить вільний костюм, а клієнт отримує посилання з датами', async () => {
    const day = addDays(today, 80);
    const { client, id } = await booked(day, addDays(day, 1), 'pending');
    await client.get(`/bookings/${id}/alternatives`).expect(403);
    const { body: options } = await manager.get(`/bookings/${id}/alternatives`).expect(200);
    expect(options.length).toBeGreaterThan(0);
    expect(options.map((option: { id: number }) => option.id)).not.toContain(costumeId);
    expect(options[0].themes.length).toBeGreaterThan(0);

    await manager.post(`/bookings/${id}/alternatives`, { costumeId }).expect(409);
    await manager.post(`/bookings/${id}/alternatives`, { costumeId: options[0].id }).expect(204);
    await test.app.get(NotificationsService).processEvents();
    const { body: news } = await client.get('/me/notifications').expect(200);
    expect(news.items[0]).toMatchObject({
      title: 'Радимо інший костюм',
      link: `/costumes/${options[0].id}?from=${day}&to=${addDays(day, 1)}&size=M`,
    });
  });

  it('річ на чистці не видають, доки її не почистять', async () => {
    const day = addDays(today, 85);
    const { id, items } = await booked(day, day);
    const itemId = items[0]!.id;
    const { body: item } = await manager.patch(`/manager/items/${itemId}`, { condition: 'cleaning' }).expect(200);
    expect(item.state).toBe('cleaning');
    expect((await details(id)).problems).toEqual([{ itemId, problem: 'cleaning' }]);
    await manager.patch(`/manager/items/${itemId}`, { condition: 'available' }).expect(200);
    expect((await details(id)).problems).toEqual([]);
  });
});

describe('аналітика', () => {
  it('рахує дохід, завантаженість і популярні костюми', async () => {
    const { id } = await booked(today, addDays(today, 1));
    const load = async () => (await manager.get('/manager/analytics').query({ months: 3 }).expect(200)).body as Analytics;
    const before = await load();
    expect(before.revenue).toHaveLength(3);
    expect(before.revenue.at(-1)).toEqual({ month: today.slice(0, 7), total: 0, bookings: 0 });
    expect(before.today).toMatchObject({ toIssue: 1, issued: 0 });

    await issue(id);
    const after = await load();
    const { totalPrice } = await details(id);
    expect(after.revenue.at(-1)).toEqual({ month: today.slice(0, 7), total: totalPrice, bookings: 1 });
    expect(after.topCostumes).toEqual([{ id: costumeId, title: 'Королівська маскарадна сукня', bookings: 1, total: totalPrice }]);
    expect(after.occupancy[0]!.percent).toBeGreaterThan(0);
    expect(after.themes.map(({ bookings }) => bookings)).toEqual([1, 1]);

    const { items } = await details(id);
    const report = [{ itemId: items[0]!.id, state: 'lost', charge: 7000 }, ...allOk(items.slice(1))];
    await manager.post(`/bookings/${id}/return`, { items: report }).expect(200);
    const dropped = await booked(addDays(today, 20), addDays(today, 20));
    await dropped.client.patch(`/bookings/${dropped.id}/status`, { status: 'cancelled' }).expect(200);
    const last = await load();
    expect(last.profitable).toMatchObject([{ id: costumeId, total: totalPrice + 7000 }]);
    expect(last.outcomes).toEqual({ all: 2, cancelledByClient: 1, cancelledByManager: 0, rejected: 0, expired: 0 });
    expect(last.damages).toMatchObject({ damaged: 0, lost: 1, charged: 7000, items: [{ count: 1 }] });
    await manager.get('/manager/analytics').query({ months: 5 }).expect(400);
  });
});

describe('гроші', () => {
  it('видача приймає оренду й заставу, повернення віддає заставу без утриманого', async () => {
    const { id, items } = await booked();
    const before = await details(id);
    expect([before.rentDue, before.payments]).toEqual([before.totalPrice, []]);
    // Клієнт заплатив оренду наперед.
    await manager.post(`/bookings/${id}/payments`, { method: 'card' }).expect(200);
    await manager.post(`/bookings/${id}/payments`, { method: 'card' }).expect(409);

    await manager.post(`/bookings/${id}/issue`, {}).expect(400);
    const wrong = await manager.post(`/bookings/${id}/issue`, { codes: ['НЕ-ТОЙ'] }).expect(400);
    expect(wrong.body.message).toContain('НЕ-ТОЙ');
    await manager.post(`/bookings/${id}/issue`, { codes: [before.items[0]!.code] }).expect(400);
    await manager.post(`/bookings/${id}/issue`, { codes: before.items.map(({ code }) => code.toLowerCase()) }).expect(200);

    const report = [{ itemId: items[0]!.id, state: 'damaged', note: 'Пляма', charge: 5000 }, ...allOk(items.slice(1))];
    const month = today.slice(0, 7);
    const cash = async () => (await manager.get('/manager/cash').query({ month }).expect(200)).body as Cash;
    expect((await cash()).depositsHeld).toBe(before.deposit);
    const { body } = await manager.post(`/bookings/${id}/return`, { items: report }).expect(200);
    expect((body as ManagerBookingDetails).payments.map(({ kind, method, amount }) => [kind, method, amount])).toEqual([
      ['rent', 'card', before.totalPrice],
      ['deposit', 'cash', before.deposit],
      ['deposit', 'cash', 5000 - before.deposit],
    ]);
    expect(await cash()).toMatchObject({
      rent: { cash: 0, card: before.totalPrice },
      withheld: 5000,
      depositsHeld: 0,
      unsettled: [],
    });
  });

  it('доплату за продовження бере разом із поверненням, а журнал бачить усі гроші', async () => {
    const { client, id, items } = await booked();
    await issue(id);
    expect((await client.get(`/bookings/${id}`)).body.rentDue).toBe(0);
    await client.post(`/bookings/${id}/requests`, { kind: 'extension', endDate: addDays(today, 1) }).expect(200);
    const { rentDue, totalPrice, deposit } = await details(id);
    expect(rentDue).toBeGreaterThan(0);
    expect((await client.get(`/bookings/${id}`)).body.rentDue).toBe(rentDue);

    // Працівник відкрив сторінку ще до продовження, тому бачив іншу суму.
    await manager.post(`/bookings/${id}/return`, { items: allOk(items), rentDue: 0 }).expect(409);
    const { body } = await manager.post(`/bookings/${id}/return`, { items: allOk(items), rentDue }).expect(200);
    const { payments, decisions, rentDue: left } = body as ManagerBookingDetails;
    expect(left).toBe(0);
    expect(payments.map(({ kind, amount }) => [kind, amount])).toEqual([
      ['rent', totalPrice - rentDue],
      ['deposit', deposit],
      ['rent', rentDue],
      ['deposit', -deposit],
    ]);
    const money = decisions.filter(({ text }) => /прийнято|повернуто/.test(text));
    expect(money).toHaveLength(4);
    const { body: overview } = await manager.get('/manager/overview').expect(200);
    expect(overview.today.cleaning).toBe(items.length);
  });

  it('за скасовану сплачену бронь показує, скільки повернути', async () => {
    const { id } = await booked(addDays(today, 5), addDays(today, 5));
    const { totalPrice } = await details(id);
    await manager.post(`/bookings/${id}/payments`, { method: 'cash' }).expect(200);
    await manager.patch(`/bookings/${id}/status`, { status: 'cancelled', reason: 'Костюм пошкоджено' }).expect(200);
    const { unsettled } = (await manager.get('/manager/cash').query({ month: today.slice(0, 7) })).body as Cash;
    expect(unsettled).toMatchObject([{ bookingId: id, rentDue: -totalPrice }]);
    const { body } = await manager.post(`/bookings/${id}/payments`, { method: 'cash' }).expect(200);
    expect(body.rentDue).toBe(0);
  });
});

describe('календар', () => {
  it('показує броні, які зачіпають місяць', async () => {
    const { id } = await booked(today, addDays(today, 2));
    const month = async (value: string) =>
      (await manager.get('/manager/calendar').query({ month: value }).expect(200)).body as Calendar;
    expect(await month(today.slice(0, 7))).toMatchObject([
      { costumeId, bookings: [{ id, startDate: today, status: 'confirmed' }] },
    ]);
    expect(await month('2020-01')).toEqual([]);
    await manager.get('/manager/calendar').query({ month: '2020-13' }).expect(400);
  });
});
