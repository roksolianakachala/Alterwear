import { randomUUID } from 'node:crypto';
import {
  addDays,
  kyivDate,
  type Availability,
  type Booking,
  type FamilyBooking,
  type FamilyCheck,
  type FamilyMember,
  type FamilySet,
} from '@alterwear/shared';
import { eq, inArray, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { seedFamilies } from '../src/db/seed-database.js';
import { BookingService } from '../src/modules/booking/application/booking.service.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let sets: FamilySet[];
let shift = 3;
/** Кожен тест бере власні дати, щоб не заважати іншим. */
const nextDay = () => addDays(kyivDate(), (shift += 6));

async function as(userId: string = randomUUID()) {
  const auth = `Bearer ${await test.token(userId)}`;
  const send = (method: 'get' | 'post' | 'patch', path: string, body?: object, key: string = randomUUID()) =>
    request(test.app.getHttpServer())[method](`/api/v1${path}`).set('Authorization', auth).set('Idempotency-Key', key).send(body);
  return { userId, send };
}
const ask = (path: string, body: object) => request(test.app.getHttpServer()).post(`/api/v1/families/${path}`).send(body);
const check = async (members: FamilyMember[], from?: string, to = from) =>
  (await ask('check', { members, from, to }).expect(200)).body as FamilyCheck;
const setOf = (slug: string) => sets.find((set) => set.slug === slug)!;
const member = (slug: string, title: string, size: string) =>
  ({
    costumeId: setOf(slug).costumes.find((costume) => costume.title === title)!.id,
    size,
    choices: [],
  }) as unknown as FamilyMember;

const foxes = () => [
  member('forest', 'Лисичка', 'M'),
  member('forest', 'Лис', 'L'),
  member('forest', 'Лисичка (для дітей)', '116-122'),
  member('forest', 'Лис (для дітей)', '92-98'),
];
const requestOf = ({ members }: FamilyCheck, slug: string, from: string, to = from) => ({
  setId: setOf(slug).id,
  from,
  to,
  members: members.map(({ costumeId, items }) => ({ costumeId, items: items.map(({ id }) => id) })),
});
async function book(members = foxes(), from = nextDay()) {
  const client = await as();
  const body = requestOf(await check(members, from), 'forest', from);
  const family = (await client.send('post', '/family-bookings', body).expect(200)).body as FamilyBooking;
  return { client, family, body, from };
}

beforeAll(async () => {
  test = await startApp();
  sets = (await request(test.app.getHttpServer()).get('/api/v1/families').expect(200)).body as FamilySet[];
});
afterAll(() => test?.app.close());

describe('сімейні теми', () => {
  it('п’ять тем, у кожній є пара для мами й тата та костюми для дітей', async () => {
    expect(sets).toHaveLength(5);
    for (const { title, costumes } of sets) {
      expect(
        costumes.slice(0, 2).map(({ audience }) => audience),
        title,
      ).toEqual(['adult', 'adult']);
      expect(costumes.filter(({ audience }) => audience === 'child').length, title).toBeGreaterThanOrEqual(3);
      expect(costumes.every(({ sizes, imageUrl }) => sizes.length > 0 && imageUrl)).toBe(true);
    }
    await test.db.transaction(seedFamilies);
    expect(await test.db.select().from(t.familySets)).toHaveLength(5);
  });

  it('рахує ціну кожного й загальну', async () => {
    const from = nextDay();
    const result = await check(foxes(), from, addDays(from, 1));
    expect(result.status).toBe('free');
    expect(result.total).toBe(result.members.reduce((sum, { price }) => sum + price.total, 0));
    expect(result.members.every(({ price, items }) => price.days === 2 && items.length === 2)).toBe(true);
    const ids = result.members.flatMap(({ items }) => items.map(({ id }) => id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('одну річ не дає двом і пояснює, чому комусь не вистачило', async () => {
    const twins = [member('forest', 'Лис (для дітей)', '92-98'), member('forest', 'Лис (для дітей)', '92-98')];
    const { status, members } = await check(twins);
    expect(status).toBe('busy');
    expect(members.map(({ status }) => status).sort()).toEqual(['busy', 'free']);
    expect(members.find(({ status }) => status === 'busy')!.note).toContain('уже взяв хтось із родини');
  });
});

describe('бронь на всю родину', () => {
  it('створює бронь кожному, рахується як один резерв і підтверджується разом', async () => {
    const { client, family, body, from } = await book();
    expect(family.title).toBe('Лісова родина');
    expect(family.bookings.map(({ size, status }) => [size, status])).toEqual([
      ['M', 'hold'],
      ['L', 'hold'],
      ['116-122', 'hold'],
      ['92-98', 'hold'],
    ]);
    expect(family.bookings[0]!.family!.bookings).toHaveLength(4);

    // Друга родина в того самого клієнта ще вміщається в ліміт резервів.
    const later = nextDay();
    await client.send('post', '/family-bookings', requestOf(await check(foxes(), later), 'forest', later)).expect(200);

    const confirmed = (await client.send('post', `/family-bookings/${family.id}/confirm`).expect(200)).body as FamilyBooking;
    expect(confirmed.bookings.every(({ status }) => status === 'confirmed')).toBe(true);
    await client.send('post', `/family-bookings/${family.id}/confirm`).expect(200);

    await test.app.get(NotificationsService).processEvents();
    const messages = await test.db.select().from(t.notifications).where(eq(t.notifications.profileId, client.userId));
    expect(messages.filter(({ title }) => title === 'Бронь підтверджено')).toHaveLength(1);

    const stranger = await as();
    await stranger.send('get', `/family-bookings/${family.id}`).expect(404);
    await stranger.send('post', `/family-bookings/${family.id}/cancel`).expect(404);
    await stranger.send('post', '/family-bookings', body).expect(409);

    const calendar = (await ask('availability', { members: foxes(), from, to: from }).expect(200)).body as Availability;
    expect(calendar.days).toEqual([{ date: from, status: 'busy' }]);
    expect(calendar.parts).toHaveLength(4);
    const { status, nearest } = await check(foxes(), from);
    expect(status).toBe('busy');
    expect(nearest).toHaveLength(3);
    expect((await check(foxes(), nearest[0])).status).toBe('free');
  });

  it('повтор запиту не створює другого замовлення', async () => {
    const from = nextDay();
    const client = await as();
    const body = requestOf(await check(foxes(), from), 'forest', from);
    const key = randomUUID();
    const first = (await client.send('post', '/family-bookings', body, key).expect(200)).body as FamilyBooking;
    const second = (await client.send('post', '/family-bookings', body, key).expect(200)).body as FamilyBooking;
    expect(second.id).toBe(first.id);
    await client.send('post', '/family-bookings', { ...body, to: addDays(from, 1) }, key).expect(409);
  });

  it('якщо зайнято хоч один костюм, не резервує нічого', async () => {
    const from = nextDay();
    const body = requestOf(await check(foxes(), from), 'forest', from);
    const rival = await as();
    const { costumeId, items } = body.members[3]!;
    await rival.send('post', '/bookings', { costumeId, items, from, to: from }).expect(200);
    const client = await as();
    await client.send('post', '/family-bookings', body).expect(409);
    expect((await client.send('get', '/bookings').expect(200)).body).toEqual([]);
    expect(await test.db.select().from(t.familyBookings).where(eq(t.familyBookings.customerId, client.userId))).toEqual([]);
  });

  it('із двох родин одночасно костюми дістаються лише одній', async () => {
    const from = nextDay();
    const body = requestOf(await check(foxes(), from), 'forest', from);
    const clients = await Promise.all([as(), as(), as()]);
    const answers = await Promise.all(clients.map((client) => client.send('post', '/family-bookings', body)));
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
  });

  it('скасовує всю родину або лише одного', async () => {
    const { client, family, from } = await book();
    await client.send('post', `/family-bookings/${family.id}/confirm`).expect(200);
    await client.send('patch', `/bookings/${family.bookings[2]!.id}/status`, { status: 'cancelled' }).expect(200);
    const left = (await client.send('get', `/family-bookings/${family.id}`).expect(200)).body as FamilyBooking;
    expect(left.bookings.map(({ status }) => status)).toEqual(['confirmed', 'confirmed', 'cancelled', 'confirmed']);
    const none = (await client.send('post', `/family-bookings/${family.id}/cancel`).expect(200)).body as FamilyBooking;
    expect(none.bookings.every(({ status }) => status === 'cancelled')).toBe(true);
    await client.send('post', `/family-bookings/${family.id}/cancel`).expect(409);
    expect((await check(foxes(), from)).status).toBe('free');
  });

  it('прострочений резерв родини підтвердити вже не можна', async () => {
    const { client, family } = await book();
    const ids = family.bookings.map(({ id }) => id);
    await test.db
      .update(t.bookings)
      .set({ holdExpiresAt: sql`now() - interval '1 minute'` })
      .where(inArray(t.bookings.id, ids));
    await client.send('post', `/family-bookings/${family.id}/confirm`).expect(409);
    await test.app.get(BookingService).expireHolds();
    const after = (await client.send('get', `/bookings/${ids[0]}`).expect(200)).body as Booking;
    expect(after.family!.bookings.every(({ status }) => status === 'expired')).toBe(true);
  });

  it('не приймає чужих костюмів, однієї речі на двох і самотньої людини', async () => {
    const from = nextDay();
    const client = await as();
    const body = requestOf(await check(foxes(), from), 'forest', from);
    await client.send('post', '/family-bookings', { ...body, setId: setOf('easter').id }).expect(400);
    await client.send('post', '/family-bookings', { ...body, members: [body.members[0], body.members[0]] }).expect(400);
    await client.send('post', '/family-bookings', { ...body, members: body.members.slice(0, 1) }).expect(400);
  });
});
