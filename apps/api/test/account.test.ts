import { randomUUID } from 'node:crypto';
import { addDays, kyivDate, type Booking, type ExtensionOptions, type Notifications } from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as t from '../src/db/schema.js';
import { Mailer, type Mail } from '../src/modules/notifications/mailer.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let costumeId: number;
let manager: Awaited<ReturnType<typeof as>>;
let service: NotificationsService;
const today = kyivDate();

async function as(userId: string = randomUUID()) {
  const auth = `Bearer ${await test.token(userId)}`;
  const send = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, body?: object) =>
    request(test.app.getHttpServer())[method](`/api/v1${path}`).set('Authorization', auth).send(body);
  const hold = async (from: string, to: string, size = 'M') =>
    (await send('post', '/bookings', { costumeId, size, from, to }).set('Idempotency-Key', randomUUID()).expect(200))
      .body as Booking;
  const news = async () => {
    await service.processEvents();
    return (await send('get', '/me/notifications').expect(200)).body as Notifications;
  };
  return { userId, send, hold, news };
}
async function confirmed(from: string, to: string, size?: string) {
  const client = await as();
  const { id } = await client.hold(from, to, size);
  await client.send('post', `/bookings/${id}/confirm`).expect(200);
  return { client, id };
}

beforeAll(async () => {
  test = await startApp();
  service = test.app.get(NotificationsService);
  const costumes = await test.db.select().from(t.costumes);
  costumeId = costumes.find(({ title }) => title === 'Королівська маскарадна сукня')!.id;
  const id = randomUUID();
  await test.db.insert(t.profiles).values({ id, email: 'manager@example.com', role: 'manager' });
  manager = await as(id);
});
afterEach(() => test.db.execute(sql`truncate bookings, outbox_events, notifications cascade`));
afterAll(() => test?.app.close());

describe('сповіщення', () => {
  it('приходять клієнту один раз, а менеджера звичайна бронь не турбує і позначаються прочитаними', async () => {
    const before = (await manager.news()).items;
    const { client } = await confirmed(addDays(today, 5), addDays(today, 5));
    const mine = await client.news();
    expect(mine.items.map(({ title }) => title)).toEqual(['Бронь підтверджено']);
    expect(mine.unread).toBe(1);
    expect((await manager.news()).items).toEqual(before);
    expect((await client.news()).items).toHaveLength(1);

    await client.send('put', '/me/notifications/read', { upTo: mine.items[0]!.id }).expect(204);
    expect(await client.news()).toMatchObject({ unread: 0, items: [{ isRead: true }] });
  });

  it('нагадують про видачу напередодні й не повторюються', async () => {
    const soon = await confirmed(addDays(today, 1), addDays(today, 2));
    const later = await confirmed(addDays(today, 6), addDays(today, 6));
    await service.remind();
    await service.remind();
    const titles = async ({ client }: typeof soon) => (await client.news()).items.map(({ title }) => title);
    expect((await titles(soon)).filter((title) => title === 'Скоро свято')).toHaveLength(1);
    expect(await titles(later)).not.toContain('Скоро свято');
  });

  it('невдалу подію повторюють пізніше, а решту обробляють', async () => {
    await test.db.insert(t.outboxEvents).values({ type: 'booking.status_changed', payload: { bookingId: 'зламано' } });
    const { client } = await confirmed(addDays(today, 5), addDays(today, 5));
    expect((await client.news()).items).toHaveLength(1);
    const [broken] = await test.db
      .select()
      .from(t.outboxEvents)
      .where(sql`processed_at is null`);
    expect(broken).toMatchObject({ attempts: 1 });
    expect(broken!.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
  });
});

describe('продовження оренди', () => {
  const options = async ({ client, id }: { client: Awaited<ReturnType<typeof as>>; id: number }) =>
    (await client.send('get', `/bookings/${id}/extension`).expect(200)).body as ExtensionOptions;

  it('дозволено до наступної броні, а після згоди змінює дати й ціну', async () => {
    const from = addDays(today, 5);
    const first = await confirmed(from, addDays(from, 1));
    const items = (await first.client.send('get', `/bookings/${first.id}`)).body.items as { id: number }[];
    const all = await options(first);
    expect(all[0]!.endDate).toBe(addDays(from, 2));

    // Ті самі речі заброньовано через 6 днів, ще день потрібен на чистку.
    const next = addDays(from, 6);
    await (
      await as()
    )
      .send('post', '/bookings', { costumeId, from: next, to: next, items: items.map(({ id }) => id) })
      .set('Idempotency-Key', randomUUID())
      .expect(200);
    const limited = await options(first);
    expect(limited.at(-1)!.endDate).toBe(addDays(from, 4));
    await first.client
      .send('post', `/bookings/${first.id}/requests`, { kind: 'extension', endDate: addDays(from, 5) })
      .expect(409);

    const before = (await first.client.send('get', `/bookings/${first.id}`)).body as Booking;
    const { body } = await first.client
      .send('post', `/bookings/${first.id}/requests`, { kind: 'extension', endDate: addDays(from, 3) })
      .expect(200);
    await first.client
      .send('post', `/bookings/${first.id}/requests`, { kind: 'extension', endDate: addDays(from, 2) })
      .expect(409);
    const requestId = (body as Booking).requests[0]!.id;
    await first.client.send('patch', `/requests/${requestId}`, { status: 'accepted' }).expect(403);
    const after = (await manager.send('patch', `/requests/${requestId}`, { status: 'accepted' }).expect(200)).body as Booking;
    expect(after.endDate).toBe(addDays(from, 3));
    expect(after.totalPrice).toBe(before.totalPrice + after.requests[0]!.extraPrice!);
    expect((await first.client.news()).items[0]!.title).toBe('Оренду продовжено');
  });

  it('недоступне чужому клієнту', async () => {
    const { id } = await confirmed(addDays(today, 5), addDays(today, 5));
    await (await as()).send('get', `/bookings/${id}/extension`).expect(404);
  });
});

describe('прохання про заміну', () => {
  it('закривається, коли менеджер пропонує річ', async () => {
    const { client, id } = await confirmed(addDays(today, 5), addDays(today, 5));
    const { items } = (await client.send('get', `/bookings/${id}`)).body as Booking;
    const body = { kind: 'replacement', itemId: items[0]!.id, comment: 'Хочу інший колір' };
    const { requests } = (await client.send('post', `/bookings/${id}/requests`, body).expect(200)).body as Booking;
    expect(requests).toMatchObject([{ kind: 'replacement', status: 'pending', itemId: items[0]!.id }]);
    await manager.send('patch', `/requests/${requests[0]!.id}`, { status: 'accepted' }).expect(400);

    const [option] = (await manager.send('get', `/bookings/${id}/items/${items[0]!.id}/replacements`).expect(200)).body;
    await manager
      .send('post', `/bookings/${id}/replacements`, {
        oldItemId: items[0]!.id,
        newItemId: option.id,
        reason: 'За вашим проханням',
      })
      .expect(200);
    const updated = (await client.send('get', `/bookings/${id}`)).body as Booking;
    expect(updated.requests[0]!.status).toBe('accepted');
    expect(updated.replacements[0]!.status).toBe('pending');
  });
});

describe('скасування', () => {
  it('у день видачі коштує частину оренди, а завчасне безкоштовне', async () => {
    const cancel = async (from: string) => {
      const { client, id } = await confirmed(from, from);
      const { cancelFee } = (await client.send('get', `/bookings/${id}`)).body as Booking;
      const { body } = await client.send('patch', `/bookings/${id}/status`, { status: 'cancelled' }).expect(200);
      expect(body).toMatchObject({ status: 'cancelled', cancelFee });
      return cancelFee / body.totalPrice;
    };
    expect(await cancel(today)).toBeCloseTo(0.2);
    expect(await cancel(addDays(today, 1))).toBe(0);
  });

  it('прокат пояснює причину й плати не бере', async () => {
    const { client, id } = await confirmed(today, today);
    await manager.send('patch', `/bookings/${id}/status`, { status: 'cancelled' }).expect(400);
    const reason = 'Костюм пошкоджено';
    const { body } = await manager.send('patch', `/bookings/${id}/status`, { status: 'cancelled', reason }).expect(200);
    expect(body).toMatchObject({ cancelFee: 0, statusReason: reason });
    expect((await client.news()).items[0]!.title).toBe('Бронь скасовано');
  });
});

describe('дані клієнта', () => {
  it('ім’я й телефон можна змінити', async () => {
    const client = await as();
    const { body } = await client.send('patch', '/me', { fullName: ' Олена Коваль ', phone: '067 123-45-67' }).expect(200);
    expect(body).toMatchObject({ fullName: 'Олена Коваль', phone: '+380671234567', role: 'client' });
    await client.send('patch', '/me', { fullName: 'Олена', phone: '123' }).expect(400);
  });

  it('видалення стирає особисте, лишає броні й не діє під час оренди', async () => {
    const { client, id } = await confirmed(addDays(today, 5), addDays(today, 5));
    await client.send('patch', '/me', { fullName: 'Олена', phone: '' }).expect(200);
    await client.send('put', '/me/measurements', { height: 170, chest: 90, waist: 70, hips: 96 }).expect(200);
    const exported = (await client.send('get', '/me/export').expect(200)).body;
    expect(exported).toMatchObject({ profile: { fullName: 'Олена' }, measurements: { height: 170 }, bookings: [{ id }] });

    await client.send('delete', '/me').expect(409);
    await client.send('patch', `/bookings/${id}/status`, { status: 'cancelled' }).expect(200);
    await client.send('delete', '/me').expect(204);
    await client.send('get', '/me').expect(401);

    const [profile] = await test.db.select().from(t.profiles).where(eq(t.profiles.id, client.userId));
    expect(profile).toMatchObject({ email: '', fullName: null, phone: null });
    expect(await test.db.select().from(t.measurements).where(eq(t.measurements.profileId, client.userId))).toHaveLength(0);
    expect(await test.db.select().from(t.bookings).where(eq(t.bookings.id, id))).toHaveLength(1);
    await manager.send('delete', '/me').expect(409);
  });
});

describe('листи', () => {
  it('дублюють сповіщення, повторюються після збою й вимикаються клієнтом', async () => {
    const mailer = test.app.get(Mailer);
    const sent: Mail[] = [];
    let isBroken = true;
    vi.spyOn(mailer, 'isEnabled', 'get').mockReturnValue(true);
    vi.spyOn(mailer, 'send').mockImplementation(async (mail) => {
      if (isBroken) throw new Error('пошта не відповідає');
      sent.push(mail);
    });
    const add = (profileId: string, key: string) =>
      test.db.insert(t.notifications).values({ profileId, dedupeKey: key, title: 'Лист', body: key, link: '/bookings/1' });
    await test.db.delete(t.notifications);
    const id = randomUUID();
    await test.db.insert(t.profiles).values({ id, email: 'letters@example.com' });

    await add(id, 'перший');
    await service.sendEmails();
    expect(await service.status()).toMatchObject({ failedEmails: 1, lastError: 'Error: пошта не відповідає' });
    isBroken = false;
    // Наступна спроба не раніше, ніж за хвилину.
    await service.sendEmails();
    expect(sent).toEqual([]);
    await service.retryFailed();
    await service.sendEmails();
    await service.sendEmails();
    expect(sent).toMatchObject([{ to: 'letters@example.com', body: 'перший' }]);

    await test.db.update(t.profiles).set({ wantsEmails: false }).where(eq(t.profiles.id, id));
    await add(id, 'другий');
    await service.sendEmails();
    expect(sent).toHaveLength(1);
    vi.restoreAllMocks();
  });
});
