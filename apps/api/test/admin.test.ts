import { randomUUID } from 'node:crypto';
import { addDays, kyivDate, type AdminCostume, type LogPage, type References, type UsersPage } from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { DEFAULT_DISCOUNTS } from '../src/modules/booking/domain/pricing.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let admin: Awaited<ReturnType<typeof as>>;

async function as(userId: string = randomUUID()) {
  const auth = `Bearer ${await test.token(userId)}`;
  const send = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, body?: object) =>
    request(test.app.getHttpServer())[method](`/api/v1${path}`).set('Authorization', auth).send(body);
  return { userId, send };
}
const guest = () => request(test.app.getHttpServer());
const references = async () => (await admin.send('get', '/admin/references').expect(200)).body as References;
const lastLog = async () => ((await admin.send('get', '/admin/log').expect(200)).body as LogPage).items[0]!;
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

beforeAll(async () => {
  test = await startApp();
  const id = randomUUID();
  await test.db.insert(t.profiles).values({ id, email: 'admin@example.com', role: 'admin' });
  admin = await as(id);
});
afterEach(async () => {
  await test.db.execute(sql`truncate bookings cascade`);
  await test.db.delete(t.discounts);
  await test.db.insert(t.discounts).values(DEFAULT_DISCOUNTS);
});
afterAll(() => test?.app.close());

describe('доступ', () => {
  it('менеджер не бачить адмінпанелі, а адміністратор бачить кабінет менеджера', async () => {
    const manager = await as();
    await manager.send('get', '/me').expect(200);
    await admin.send('patch', `/admin/users/${manager.userId}`, { role: 'manager' }).expect(204);
    await manager.send('get', '/manager/bookings').expect(200);
    for (const path of ['/admin/costumes', '/admin/users', '/admin/log']) await manager.send('get', path).expect(403);
    await manager.send('patch', `/admin/users/${manager.userId}`, { role: 'admin' }).expect(403);
    await admin.send('get', '/manager/bookings').expect(200);
  });

  it('власну роль змінити не можна', async () => {
    await admin.send('patch', `/admin/users/${admin.userId}`, { role: 'client' }).expect(400);
    const { items } = (await admin.send('get', '/admin/users?q=admin@').expect(200)).body as UsersPage;
    expect(items).toMatchObject([{ id: admin.userId, role: 'admin' }]);
  });
});

describe('костюм', () => {
  it('створюється з новою річчю та фото, зникає з каталогу, коли його сховали', async () => {
    await admin.send('post', '/admin/components', { name: 'Ковбойський капелюх' }).expect(204);
    await admin.send('post', '/admin/components', { name: 'Ковбойський капелюх' }).expect(409);
    await admin.send('post', '/admin/themes', { name: 'Дикий Захід', description: 'Прерії та салуни' }).expect(204);
    const { components, themes } = await references();
    const hat = components.find(({ name }) => name === 'Ковбойський капелюх')!;
    const theme = themes.find(({ name }) => name === 'Дикий Захід')!;
    const item = {
      componentTypeId: hat.id,
      code: 'cw-1',
      name: 'Капелюх шерифа',
      color: 'Коричневий',
      size: 'ONE',
      dailyPrice: 5000,
      deposit: 15000,
    };
    await admin.send('post', '/admin/items', item).expect(204);
    await admin.send('post', '/admin/items', item).expect(409);

    const upload = () => guest().post('/api/v1/admin/images').set('Content-Type', 'image/png');
    await upload().send(png).expect(401);
    const auth = `Bearer ${await test.token(admin.userId)}`;
    await upload().set('Authorization', auth).send(Buffer.from('<script>')).expect(400);
    const { url } = (await upload().set('Authorization', auth).send(png).expect(201)).body as { url: string };
    const file = await guest().get(url).expect(200).expect('Content-Type', 'image/png');
    expect(file.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(Buffer.compare(file.body as Buffer, png)).toBe(0);

    const glb = Buffer.alloc(24);
    glb.write('glTF', 'latin1');
    glb.writeUInt32LE(2, 4);
    glb.writeUInt32LE(glb.length, 8);
    const uploadModel = () => guest().post('/api/v1/admin/models').set('Content-Type', 'model/gltf-binary');
    await uploadModel().send(glb).expect(401);
    await uploadModel().set('Authorization', auth).send(glb.subarray(0, 22)).expect(400);
    const { url: modelUrl } = (await uploadModel().set('Authorization', auth).send(glb).expect(201)).body as { url: string };
    await guest().get(modelUrl).expect(200).expect('Content-Type', 'model/gltf-binary');

    const costume = {
      title: 'Шериф',
      description: 'Капелюх і зірка',
      rentalTerms: 'Як завжди',
      dailyPrice: 20000,
      deposit: 50000,
      isPublished: true,
      themeIds: [theme.id],
      components: [{ componentTypeId: hat.id, isRequired: true }],
      images: [url],
      modelUrl,
    };
    await admin.send('post', '/admin/costumes', { ...costume, components: [] }).expect(400);
    const { id } = (await admin.send('post', '/admin/costumes', costume).expect(201)).body as { id: number };
    const shown = (await guest().get(`/api/v1/costumes/${id}`).expect(200)).body;
    expect(shown).toMatchObject({ title: 'Шериф', imageUrl: url, modelUrl, sizes: ['XS', 'S', 'M', 'L', 'XL'] });
    const theme2 = (await guest().get('/api/v1/catalog?theme=dykyi-zakhid')).body;
    expect([undefined, 1]).toContain(theme2.total);

    await admin.send('put', `/admin/costumes/${id}`, { ...costume, dailyPrice: 25000, isPublished: false }).expect(204);
    expect(await lastLog()).toMatchObject({ actor: 'admin@example.com', link: `/manager/costumes/${id}` });
    expect((await lastLog()).text).toMatch(/200 грн → 250 грн, сховано/);
    await guest().get(`/api/v1/costumes/${id}`).expect(404);
    expect(((await admin.send('get', `/admin/costumes/${id}`)).body as AdminCostume)).toMatchObject({ images: [url], modelUrl });
    await admin.send('put', `/admin/costumes/${id}`, { ...costume, modelUrl: null }).expect(204);
    expect((await guest().get(`/api/v1/costumes/${id}`).expect(200)).body).toMatchObject({ images: [{ url }], modelUrl: null });
    // Каталог перевіряють інші тести, тому зайвий костюм ховаємо.
    await admin.send('put', `/admin/costumes/${id}`, { ...costume, isPublished: false }).expect(204);
    await admin.send('delete', `/admin/themes/${theme.id}`).expect(409);
  });
});

describe('довідники', () => {
  it('однакове правило не додається двічі навіть навпаки', async () => {
    const { components } = await references();
    const [a, b] = [components[0]!, components[1]!];
    const rule = {
      firstTypeId: a.id,
      firstColor: 'рожевий',
      secondTypeId: b.id,
      secondColor: 'жовтий',
      reason: 'Надто строкато',
    };
    await admin.send('post', '/admin/rules', rule).expect(204);
    const reversed = { ...rule, firstTypeId: b.id, firstColor: 'жовтий', secondTypeId: a.id, secondColor: 'рожевий' };
    await admin.send('post', '/admin/rules', reversed).expect(409);
    const added = (await references()).rules.find(({ reason }) => reason === 'Надто строкато')!;
    await admin.send('delete', `/admin/rules/${added.id}`).expect(204);
  });

  it('нові знижки одразу змінюють ціну', async () => {
    const [costume] = await test.db.select().from(t.costumes).where(eq(t.costumes.title, 'Капітан піратів'));
    const from = addDays(kyivDate(), 5);
    const percent = async () =>
      (
        await guest()
          .post('/api/v1/bookings/quote')
          .send({ costumeId: costume!.id, size: 'M', from, to: addDays(from, 3) })
          .expect(200)
      ).body.price.discountPercent;
    expect(await percent()).toBe(5);
    await admin
      .send('put', '/admin/discounts', [
        { fromDays: 4, percent: 30 },
        { fromDays: 2, percent: 3 },
      ])
      .expect(204);
    expect(await percent()).toBe(30);
    await admin
      .send('put', '/admin/discounts', [
        { fromDays: 4, percent: 30 },
        { fromDays: 4, percent: 3 },
      ])
      .expect(400);
  });
});
