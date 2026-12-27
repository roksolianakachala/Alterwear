import { randomUUID } from 'node:crypto';
import {
  addDays,
  DEFAULT_RULES,
  kyivDate,
  tailoringPrice,
  type Booking,
  type CatalogPage,
  type ExceptionsPage,
  type ManagerBookingDetails,
  type Notifications,
  type TailoringOrder,
} from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as t from '../src/db/schema.js';
import { WorkflowService } from '../src/modules/automation/workflow.service.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let manager: Awaited<ReturnType<typeof as>>;
const today = kyivDate();
const from = addDays(today, 20);
const to = addDays(today, 21);
const photo = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

async function as(userId: string = randomUUID()) {
  const auth = `Bearer ${await test.token(userId)}`;
  const send = (method: 'get' | 'post' | 'patch' | 'delete', path: string, body?: object) =>
    request(test.app.getHttpServer())[method](`/api/v1${path}`).set('Authorization', auth).send(body);
  const upload = (path: string) =>
    request(test.app.getHttpServer())
      .post(`/api/v1${path}`)
      .set('Authorization', auth)
      .set('Content-Type', 'image/jpeg')
      .send(photo);
  return { send, upload, userId };
}

const parts = [
  { garment: 'dress', fabric: 'velvet', color: 'синій' },
  { garment: 'mask', fabric: 'cotton', color: 'золотий' },
] as const;
const price = tailoringPrice([...parts], DEFAULT_RULES);
let number = 0;
const wanted = (changes: object = {}) => ({
  title: `Мальвіна ${(number += 1)}`,
  description: 'Блакитна сукня з бантом і мереживом',
  wishes: 'Щоб сукня не тиснула в плечах',
  parts,
  measurements: { height: 168, chest: 92, waist: 74, hips: 98 },
  from,
  to,
  ...changes,
});

async function requested(changes: object = {}) {
  const client = await as();
  const order = (await client.send('post', '/tailoring/orders', wanted(changes)).expect(201)).body as TailoringOrder;
  return { client, order };
}
const act = async (id: number, action: string, body: object = {}, status = 200) =>
  (await manager.send('post', `/manager/tailoring/${id}/${action}`, body).expect(status)).body as TailoringOrder;
/** Майстер погодився з ціною й датою, які бачив клієнт. */
async function accepted() {
  const { client, order } = await requested();
  const { bookingId } = await act(order.id, 'offer', { sewingFee: order.sewingFee, startDate: order.startDate });
  const see = async () => (await client.send('get', `/tailoring/orders/${order.id}`).expect(200)).body as TailoringOrder;
  const booking = async () => (await client.send('get', `/bookings/${bookingId}`).expect(200)).body as Booking;
  return { client, order, bookingId: bookingId!, see, booking };
}
describe('манекен', () => {
  it('зберігає вибрані фасони, і майстер бачить той самий образ', async () => {
    const look = [
      { garment: 'dress', style: 'short', fabric: 'satin', color: 'червоний' },
      { garment: 'accessory', style: 'gloves', fabric: 'cotton', color: 'білий' },
    ];
    const { order } = await requested({ parts: look });
    const seen = (await manager.send('get', `/tailoring/orders/${order.id}`).expect(200)).body as TailoringOrder;
    expect(seen.parts).toEqual(look);
  });

  it('приймає будь-який відтінок з палітри, а в каталог іде найближча назва кольору', async () => {
    const parts = [
      { garment: 'dress', style: 'full', fabric: 'satin', color: 'синій', shade: '#2f7a4a' },
      { garment: 'mask', style: 'venetian', fabric: 'satin', color: 'золотий' },
    ];
    const { client, order } = await requested({ parts });
    const seen = (await manager.send('get', `/tailoring/orders/${order.id}`).expect(200)).body as TailoringOrder;
    expect(seen.parts).toEqual([{ ...parts[0], color: 'зелений' }, parts[1]]);
    const { bookingId } = await act(order.id, 'offer', { sewingFee: order.sewingFee, startDate: order.startDate });
    const booking = (await client.send('get', `/bookings/${bookingId}`).expect(200)).body as Booking;
    expect(booking.items.map(({ name, color }) => [name, color])).toEqual([
      ['Сукня, атлас, #2f7a4a', 'зелений'],
      ['Маска, атлас', 'золотий'],
    ]);
    for (const shade of ['2f7a4a', '#2f7', '#gggggg', 'url(x)'])
      await client.send('post', '/tailoring/orders', wanted({ parts: [{ ...parts[0], shade }] })).expect(400);
  });

  it('не приймає фасон від іншої речі', async () => {
    const client = await as();
    const look = [{ garment: 'dress', style: 'sabre', fabric: 'satin', color: 'червоний' }];
    await client.send('post', '/tailoring/orders', wanted({ parts: look })).expect(400);
  });
});
const run = () => test.app.get(WorkflowService).run();
const inCatalog = async (title: string) =>
  (
    (await request(test.app.getHttpServer()).get('/api/v1/costumes').query({ pageSize: 48 }).expect(200)).body as CatalogPage
  ).items.find((item) => item.title === title);
/** Ніби день видачі настав. */
const startToday = async (bookingId: number) => {
  await test.db.update(t.bookings).set({ startDate: today, endDate: today }).where(eq(t.bookings.id, bookingId));
  await test.db.execute(sql`
    update inventory_allocations set occupied_period = tstzrange(now() - interval '1 day', now() + interval '1 day')
    where booking_id = ${bookingId}`);
};

beforeAll(async () => {
  test = await startApp();
  const id = randomUUID();
  await test.db.insert(t.profiles).values({ id, email: 'manager@example.com', role: 'manager' });
  manager = await as(id);
});
afterAll(() => test?.app.close());

describe('заявка на пошиття', () => {
  it('рахує ціну на сервері, підбирає розмір і чекає на майстра', async () => {
    const { order, client } = await requested();
    expect(order).toMatchObject({
      status: 'review',
      size: 'M',
      sewingFee: price.sewingFee,
      rent: price.dailyPrice * 2,
      deposit: price.deposit,
      bookingId: null,
      isPublished: false,
    });
    expect((await client.send('get', '/tailoring/orders').expect(200)).body).toHaveLength(1);
    await (await as()).send('get', `/tailoring/orders/${order.id}`).expect(404);
    await client.send('get', '/manager/tailoring').expect(403);
    await client.send('post', `/manager/tailoring/${order.id}/offer`, { sewingFee: 0, startDate: from }).expect(403);
  });

  it('не приймає зайняту назву, минулу дату й чужі фото', async () => {
    const { order, client } = await requested();
    await client.send('post', '/tailoring/orders', wanted({ title: order.title.toUpperCase() })).expect(409);
    await client.send('post', '/tailoring/orders', wanted({ title: 'Королівська маскарадна сукня' })).expect(409);
    await client.send('post', '/tailoring/orders', wanted({ from: today, to: today })).expect(400);
    await client.send('post', '/tailoring/orders', wanted({ parts: [] })).expect(400);

    const { url } = (await client.upload('/tailoring/photos').expect(201)).body as { url: string };
    await (await as()).send('post', '/tailoring/orders', wanted({ photos: [url] })).expect(400);
    const mine = (await client.send('post', '/tailoring/orders', wanted({ photos: [url] })).expect(201)).body as TailoringOrder;
    expect(mine.photos).toEqual([url]);
  });

  it('обмежує кількість заявок на розгляді', async () => {
    const { client } = await requested();
    for (const status of [201, 201, 409]) await client.send('post', '/tailoring/orders', wanted()).expect(status);
  });

  it('відсуває строк, коли майстерня завантажена', async () => {
    const earliest = async () =>
      ((await request(test.app.getHttpServer()).get('/api/v1/tailoring/terms').expect(200)).body as { earliestDate: string })
        .earliestDate;
    expect(await earliest()).toBe(addDays(today, DEFAULT_RULES.tailoringDays));
    const orders = [await accepted(), await accepted(), await accepted()];
    expect(await earliest()).toBe(addDays(today, DEFAULT_RULES.tailoringDays * 2));
    for (const { client, bookingId } of orders)
      await client.send('patch', `/bookings/${bookingId}/status`, { status: 'cancelled' }).expect(200);
    expect(await earliest()).toBe(addDays(today, DEFAULT_RULES.tailoringDays));
  });
});

describe('домовленість', () => {
  it('без змін одразу створює бронь, а костюм ще не видно в каталозі', async () => {
    const { order, see, booking, client } = await accepted();
    expect(await see()).toMatchObject({ status: 'accepted', prepayUntil: addDays(today, DEFAULT_RULES.tailoringPrepayDays) });
    const created = await booking();
    expect(created).toMatchObject({
      status: 'confirmed',
      totalPrice: order.sewingFee + order.rent,
      sewingFee: order.sewingFee,
      rentDue: order.sewingFee + order.rent,
      cancelFee: 0,
      tailoring: { id: order.id, status: 'accepted', isPublished: false },
    });
    expect(created.items.map(({ name, size, color }) => [name, size, color])).toEqual([
      ['Сукня, оксамит', 'M', 'синій'],
      ['Маска, бавовна', 'ONE', 'золотий'],
    ]);
    expect(await inCatalog(order.title)).toBeUndefined();
    await client.send('post', '/bookings/quote', { costumeId: created.costume.id, size: 'M', from, to }).expect(404);
  });

  it('іншу ціну чи дату спершу погоджує клієнт', async () => {
    const { order, client } = await requested();
    const startDate = addDays(from, 5);
    const offered = await act(order.id, 'offer', { sewingFee: order.sewingFee + 50000, startDate, note: 'Парча дорожча' });
    expect(offered).toMatchObject({
      status: 'offered',
      startDate,
      endDate: addDays(to, 5),
      bookingId: null,
      note: 'Парча дорожча',
    });
    await (await as()).send('post', `/tailoring/orders/${order.id}/answer`, { answer: 'accept' }).expect(404);
    const { body } = await client.send('post', `/tailoring/orders/${order.id}/answer`, { answer: 'accept' }).expect(200);
    expect(body).toMatchObject({ status: 'accepted', sewingFee: order.sewingFee + 50000 });
    await client.send('post', `/tailoring/orders/${order.id}/answer`, { answer: 'cancel' }).expect(409);
  });

  it('відмова й скасування закривають заявку', async () => {
    const first = await requested();
    await act(first.order.id, 'decline', { reason: '' }, 400);
    expect(await act(first.order.id, 'decline', { reason: 'Немає такої тканини' })).toMatchObject({ status: 'declined' });
    await act(first.order.id, 'offer', { sewingFee: 0, startDate: from }, 409);
    const second = await requested();
    const { body } = await second.client
      .send('post', `/tailoring/orders/${second.order.id}/answer`, { answer: 'cancel' })
      .expect(200);
    expect(body.status).toBe('cancelled');
  });
});

describe('пошиття й оренда', () => {
  it('веде костюм від передоплати до каталогу', async () => {
    const { order, bookingId, see, booking, client } = await accepted();
    await act(order.id, 'stage', { status: 'fitting' }, 409);
    expect(await act(order.id, 'start', { method: 'card' })).toMatchObject({ status: 'sewing' });
    expect(await booking()).toMatchObject({ rentDue: order.rent, cancelFee: order.sewingFee });

    // Недошитий костюм видати не можна, і стан його речей працівник не змінює.
    await startToday(bookingId);
    const codes = (await booking()).items.map(({ code }) => code);
    const refused = await manager.send('post', `/bookings/${bookingId}/issue`, { codes }).expect(409);
    expect(refused.body.message).toContain('ще шиється');
    const { body: item } = await manager
      .send('patch', `/manager/items/${(await booking()).items[0]!.id}`, { condition: 'available' })
      .expect(200);
    expect(item.state).toBe('sewing');
    await run();
    const cases = async () => ((await manager.send('get', '/manager/exceptions').expect(200)).body as ExceptionsPage).items;
    expect((await cases()).filter((entry) => entry.bookingId === bookingId).map(({ kind }) => kind)).toEqual(['sewing']);

    await act(order.id, 'stage', { status: 'fitting' });
    const { url } = (await manager.upload('/admin/images').expect(201)).body as { url: string };
    await act(order.id, 'stage', { status: 'ready', photos: [url] });
    expect((await cases()).filter((entry) => entry.bookingId === bookingId)).toEqual([]);
    await run();
    expect(await inCatalog(order.title)).toBeUndefined();

    await manager.send('post', `/bookings/${bookingId}/issue`, { codes }).expect(200);
    const items = (await booking()).items.map(({ id }) => ({ itemId: id, state: 'ok' }));
    await manager.send('post', `/bookings/${bookingId}/return`, { items }).expect(200);
    await run();
    expect(await inCatalog(order.title)).toMatchObject({ dailyPrice: order.dailyPrice, imageUrl: url, sizes: ['M'] });
    expect(await see()).toMatchObject({ status: 'ready', isPublished: true });

    // Якщо адміністратор потім сховає костюм, система не поверне його сама.
    await test.db.update(t.costumes).set({ isPublished: false }).where(eq(t.costumes.title, order.title));
    await run();
    expect(await inCatalog(order.title)).toBeUndefined();

    await test.app.get(NotificationsService).processEvents();
    const { items: messages } = (await client.send('get', '/me/notifications').expect(200)).body as Notifications;
    const titles = messages.map(({ title }) => title);
    for (const title of [
      'Пошиття прийнято',
      'Почали шити',
      'Запрошуємо на примірку',
      'Костюм готовий',
      'Ваш костюм у каталозі',
    ]) {
      expect(titles).toContain(title);
    }
  });

  it('пошкоджений костюм потрапляє в каталог лише після ремонту', async () => {
    const { order, bookingId, booking } = await accepted();
    await act(order.id, 'start');
    await act(order.id, 'stage', { status: 'ready' });
    await startToday(bookingId);
    const { items } = await booking();
    await manager.send('post', `/bookings/${bookingId}/issue`, { codes: items.map(({ code }) => code) }).expect(200);
    const report = items.map(({ id }, index) => ({ itemId: id, state: index ? 'ok' : 'damaged', note: index ? '' : 'Плями' }));
    await manager.send('post', `/bookings/${bookingId}/return`, { items: report }).expect(200);
    await run();
    expect(await inCatalog(order.title)).toBeUndefined();
    await manager.send('patch', `/manager/items/${items[0]!.id}`, { condition: 'available' }).expect(200);
    await run();
    expect(await inCatalog(order.title)).toBeDefined();
  });

  it('клієнт скасував під час пошиття: доплата лишається, а костюм дошивають для каталогу', async () => {
    const { order, bookingId, client, booking } = await accepted();
    await act(order.id, 'start');
    await client.send('patch', `/bookings/${bookingId}/status`, { status: 'cancelled' }).expect(200);
    expect(await booking()).toMatchObject({ status: 'cancelled', cancelFee: order.sewingFee, rentDue: 0 });
    await act(order.id, 'stage', { status: 'ready' });
    await run();
    expect(await inCatalog(order.title)).toBeDefined();
  });

  it('прокат скасував під час пошиття: гроші повертають, замовлення закрито', async () => {
    const { order, bookingId, see, booking } = await accepted();
    await act(order.id, 'start');
    await manager
      .send('patch', `/bookings/${bookingId}/status`, { status: 'cancelled', reason: 'Захворіла майстриня' })
      .expect(200);
    expect(await booking()).toMatchObject({ cancelFee: 0, rentDue: -order.sewingFee });
    expect(await see()).toMatchObject({ status: 'cancelled' });
    await requested({ title: order.title });
  });

  it('без передоплати замовлення закривається саме', async () => {
    const { order, see, booking } = await accepted();
    await run();
    expect((await see()).status).toBe('accepted');
    await test.db.execute(sql`update tailoring_orders set status_changed_at = now() - interval '4 days' where id = ${order.id}`);
    await run();
    expect((await see()).status).toBe('cancelled');
    expect(await booking()).toMatchObject({ status: 'cancelled', cancelFee: 0, rentDue: 0 });
  });

  it('запізнення рахується від ціни оренди, без пошиття', async () => {
    const { order, bookingId, booking } = await accepted();
    await act(order.id, 'start');
    await act(order.id, 'stage', { status: 'ready' });
    await startToday(bookingId);
    const codes = (await booking()).items.map(({ code }) => code);
    await manager.send('post', `/bookings/${bookingId}/issue`, { codes }).expect(200);
    await test.db
      .update(t.bookings)
      .set({ startDate: addDays(today, -2), endDate: addDays(today, -1) })
      .where(eq(t.bookings.id, bookingId));
    const details = (await manager.send('get', `/manager/bookings/${bookingId}`).expect(200)).body as ManagerBookingDetails;
    expect(details.lateFee).toBe(order.dailyPrice);
  });
});

describe('перука', () => {
  it('коштує однаково з будь-якою тканиною й зберігається в заявці', async () => {
    const wig = (fabric: 'cotton' | 'velvet') => ({ garment: 'wig', style: 'curls', fabric, color: 'блакитний' }) as const;
    expect(tailoringPrice([wig('velvet')], DEFAULT_RULES)).toEqual(tailoringPrice([wig('cotton')], DEFAULT_RULES));
    const { order } = await requested({ parts: [...parts, wig('cotton')] });
    expect(order.parts).toContainEqual(wig('cotton'));
    expect(order.sewingFee).toBe(tailoringPrice([...parts, wig('cotton')], DEFAULT_RULES).sewingFee);
    const { bookingId } = await act(order.id, 'offer', { sewingFee: order.sewingFee, startDate: order.startDate });
    const { rows } = await test.db.execute(sql`select i.name from inventory_items i where i.code = ${`T${order.id}-3`}`);
    expect(bookingId).toBeTruthy();
    expect(rows).toEqual([{ name: 'Перука' }]);
  });
});

describe('манекен за фото', () => {
  const answer = (parts: unknown) =>
    vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ choices: [{ message: { content: JSON.stringify({ parts }) } }] }));
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.VISION_API_KEY;
  });

  it('без ключа вимкнено, і сайт про це знає', async () => {
    const client = await as();
    expect((await client.send('get', '/tailoring/terms').expect(200)).body.canReadPhoto).toBe(false);
    await client.upload('/tailoring/look').expect(404);
  });

  it('лишає тільки речі, які вміє показати манекен', async () => {
    process.env.VISION_API_KEY = 'secret-key';
    const fetch = answer([
      { garment: 'dress', style: 'full', fabric: 'satin', color: 'синій' },
      { garment: 'dress', style: 'slim', fabric: 'satin', color: 'синій' },
      { garment: 'skirt', style: 'full', fabric: 'satin', color: 'білий' },
      { garment: 'headwear', style: 'sombrero', fabric: 'straw', color: 'золотий' },
      { garment: 'wig', style: 'curls', fabric: 'velvet', color: 'блакитний' },
      { garment: 'spaceship', style: 'full', fabric: 'satin', color: 'синій' },
      { garment: 'mask', style: 'venetian', fabric: 'satin', color: 'ultraviolet' },
      { garment: 'accessory', style: 'belt', fabric: 'satin', color: 'золотий' },
      { garment: 'accessory', style: 'necklace', fabric: 'satin', color: 'золотий' },
    ]);
    const client = await as();
    expect((await client.send('get', '/tailoring/terms').expect(200)).body.canReadPhoto).toBe(true);
    const { body } = await client.upload('/tailoring/look').expect(200);
    expect(body.parts).toEqual([
      { garment: 'dress', style: 'full', fabric: 'satin', color: 'синій' },
      { garment: 'headwear', style: 'crown', fabric: 'cotton', color: 'золотий' },
      { garment: 'wig', style: 'curls', fabric: 'cotton', color: 'блакитний' },
      { garment: 'accessory', style: 'belt', fabric: 'satin', color: 'золотий' },
      { garment: 'accessory', style: 'necklace', fabric: 'satin', color: 'золотий' },
    ]);
    // Сервіс отримує лише фото, без даних клієнта.
    expect(String(fetch.mock.calls[0]![1]!.body)).not.toContain(client.userId);
  });

  it('пояснює, коли одягу не видно або сервіс не відповідає', async () => {
    process.env.VISION_API_KEY = 'secret-key';
    const client = await as();
    answer([]);
    await client.upload('/tailoring/look').expect(422);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('limit', { status: 429 }));
    const { body } = await client.upload('/tailoring/look').expect(503);
    expect(JSON.stringify(body)).not.toContain('secret-key');
    await request(test.app.getHttpServer())
      .post('/api/v1/tailoring/look')
      .set('Content-Type', 'image/jpeg')
      .send(photo)
      .expect(401);
  });
});

describe('видалення акаунта', () => {
  it('стирає мірки, побажання й фото-приклади', async () => {
    const client = await as();
    const { url } = (await client.upload('/tailoring/photos').expect(201)).body as { url: string };
    const { body } = await client.send('post', '/tailoring/orders', wanted({ photos: [url] })).expect(201);
    expect((await client.send('get', '/me/export').expect(200)).body.tailoring).toHaveLength(1);
    await client.send('delete', '/me').expect(204);
    const [order] = await test.db.select().from(t.tailoringOrders).where(eq(t.tailoringOrders.id, body.id));
    expect(order).toMatchObject({ status: 'cancelled', wishes: '', measurements: null, photos: [] });
    await request(test.app.getHttpServer()).get(url).expect(404);
  });
});
