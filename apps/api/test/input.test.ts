import { randomUUID } from 'node:crypto';
import {
  clientReasonSchema,
  costumeInputSchema,
  discountsSchema,
  emailAddress,
  measurementsSchemaFor,
  newItemSchema,
  newPassword,
  numberFrom,
  personName,
  phoneNumber,
  returnRequestSchema,
} from '@alterwear/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { startApp, type TestApp } from './app.js';

type Schema = { safeParse: (value: unknown) => { error?: { issues: { path: PropertyKey[]; message: string }[] } } };
const errorsOf = (schema: Schema, value: unknown) =>
  (schema.safeParse(value).error?.issues ?? []).map(({ path, message }) => [path.join('.'), message].filter(Boolean).join(' | '));
const body = (height: unknown, chest: unknown, waist: unknown, hips: unknown) => ({ height, chest, waist, hips });

describe('мірки', () => {
  const adult = measurementsSchemaFor('adult');
  const child = measurementsSchemaFor('child');

  it.each([10, -170, 0, 99, 231, 1700])('дорослому не підходить зріст %s', (height) => {
    expect(errorsOf(adult, body(height, 90, 70, 96))).toContain('height | Зріст: від 100 до 230 см');
  });

  it('літери, порожнє й дробове число мають своє пояснення', () => {
    expect(errorsOf(adult, body(numberFrom('сто'), numberFrom(''), 70.5, 96))).toEqual([
      'height | Зріст: вкажіть число цифрами',
      'chest | Груди: вкажіть число цифрами',
      'waist | Талія: ціле число сантиметрів',
    ]);
  });

  it('немовля проходить як дитина, але не як дорослий', () => {
    expect(errorsOf(child, body(52, 34, 33, 33))).toEqual([]);
    expect(errorsOf(adult, body(52, 34, 33, 33))).not.toEqual([]);
    expect(errorsOf(child, body(30, 34, 33, 33))).toEqual(['height | Зріст: від 45 до 180 см']);
  });

  it('неможливе поєднання помічаємо, незвичну фігуру ні', () => {
    expect(errorsOf(adult, body(200, 50, 60, 90))).toEqual([
      'chest | Груди: 50 см не буває при зрості 200 см. Перевірте обидва числа.',
    ]);
    expect(errorsOf(adult, body(170, 90, 150, 96))).toEqual([
      'waist | Талія набагато більша за груди чи стегна. Перевірте числа.',
    ]);
    expect(errorsOf(adult, body(150, 140, 150, 155))).toEqual([]);
    expect(errorsOf(adult, body(195, 90, 70, 92))).toEqual([]);
  });
});

describe('дані людини', () => {
  it.each(['Олена', 'Анна-Марія О’Коннор', "Мар'яна Коваль", 'Zoë'])('ім’я «%s» правильне', (name) => {
    expect(errorsOf(personName, name)).toEqual([]);
  });
  it.each(['', '  ', 'О', '12345', 'Олена1', '<b>Олена</b>', '😀😀'])('ім’я «%s» хибне', (name) => {
    expect(errorsOf(personName, name)).not.toEqual([]);
  });
  it.each(['0671234567', '+380 67 123-45-67', '00380671234567', '+48 512 345 678', ''])('телефон «%s» правильний', (phone) => {
    expect(errorsOf(phoneNumber, phone)).toEqual([]);
  });
  it.each(['123', 'телефон', '06712345678901', '+38067123456', '-0671234567a'])('телефон «%s» хибний', (phone) => {
    expect(errorsOf(phoneNumber, phone)).toEqual(['Телефон: лише цифри, на зразок +380 67 123 45 67']);
  });
  it.each(['a@b', 'пошта', 'name@', 'name example@mail.com'])('пошта «%s» хибна', (email) => {
    expect(errorsOf(emailAddress, email)).toEqual(['Вкажіть адресу на зразок name@example.com']);
  });
  it('пароль має літеру, цифру й потрібну довжину', () => {
    expect(errorsOf(newPassword, 'abc12345')).toEqual([]);
    for (const password of ['a1', '12345678', 'abcdefgh', `a1${'я'.repeat(40)}`])
      expect(errorsOf(newPassword, password)).toHaveLength(1);
  });
});

describe('числа з поля', () => {
  it('розуміє пробіл і кому, решту не вгадує', () => {
    expect(['1 200,50', '-5', ' 7 ', ''].map(numberFrom)).toEqual([1200.5, -5, 7, undefined]);
    for (const text of ['abc', '12см', '1e5', '0x10', '1.2.3', '--5']) expect(numberFrom(text)).toBeNaN();
  });
});

describe('кабінет', () => {
  it('ціни, застави, коди й знижки мають межі', () => {
    const costume = {
      title: '123',
      description: 'Опис',
      rentalTerms: '',
      dailyPrice: 0,
      deposit: -100,
      themeIds: [],
      images: [],
      components: [],
    };
    const errors = errorsOf(costumeInputSchema, costume).join('\n');
    expect(errors).toContain('title | Назва: потрібні слова');
    expect(errors).toMatch(/dailyPrice \| Ціна: від 1 до 100\s000 грн/);
    expect(errors).toMatch(/deposit \| Застава: від 0 до 1\s000\s000 грн/);
    expect(errorsOf(newItemSchema, { code: 'A B!' }).join()).toContain('Код: літери, цифри й дефіс');
    expect(errorsOf(discountsSchema, [{ fromDays: 1, percent: 95 }])).toEqual(
      expect.arrayContaining([expect.stringContaining('0.fromDays | Від 2 до'), '0.percent | Від 1 до 90']),
    );
  });

  it('причина й опис пошкодження написані словами', () => {
    for (const reason of ['', '..', '12345'])
      expect(errorsOf(clientReasonSchema, { reason })[0]).toContain('Поясніть клієнту причину словами');
    const items = [{ itemId: 1, state: 'damaged', note: '---', charge: -5 }];
    expect(errorsOf(returnRequestSchema, { items })).toEqual([
      expect.stringContaining('items.0.charge | Сума: від 0'),
      'items.0.note | Опишіть пошкодження словами',
    ]);
    expect(errorsOf(returnRequestSchema, { items: [{ ...items[0], charge: 0 }] })).toEqual([
      'items.0.note | Опишіть пошкодження словами',
    ]);
  });
});

describe('сервер перевіряє те саме', () => {
  let test: TestApp;
  beforeAll(async () => {
    test = await startApp();
  });
  afterAll(() => test?.app.close());

  async function as(role: 'client' | 'manager' = 'client') {
    const id = randomUUID();
    const auth = `Bearer ${await test.token(id)}`;
    const send = (method: 'get' | 'post' | 'put' | 'patch', path: string, body?: object) =>
      request(test.app.getHttpServer())[method](`/api/v1${path}`).set('Authorization', auth).send(body);
    await send('get', '/me').expect(200);
    if (role !== 'client') await test.db.update(t.profiles).set({ role }).where(eq(t.profiles.id, id));
    return { id, send };
  }

  it('відхиляє хибні мірки з поясненням для поля й не змінює збережених', async () => {
    const client = await as();
    const good = body(170, 90, 70, 96);
    await client.send('put', '/me/measurements', good).expect(200);
    for (const height of [10, -170, 'сто', null]) {
      const { body: answer } = await client.send('put', '/me/measurements', { ...good, height }).expect(400);
      expect(JSON.stringify(answer.issues)).toContain('Зріст');
    }
    expect((await client.send('get', '/me/measurements').expect(200)).body.measurements).toEqual(good);
  });

  it('мірки, збережені до появи меж, і далі відкриваються', async () => {
    const client = await as();
    const old = { height: 25, chest: 90, waist: 70, hips: 96 };
    await client.send('put', '/me/measurements', body(170, 90, 70, 96)).expect(200);
    await test.db.update(t.measurements).set(old).where(eq(t.measurements.profileId, client.id));
    expect((await client.send('get', '/me/measurements').expect(200)).body.measurements).toEqual(old);
  });

  it('відхиляє хибні ім’я, телефон і причину', async () => {
    const client = await as();
    await client.send('patch', '/me', { fullName: '12345', phone: '' }).expect(400);
    await client.send('patch', '/me', { fullName: 'Олена', phone: 'телефон' }).expect(400);
    const manager = await as('manager');
    await manager.send('post', '/manager/tailoring/1/decline', { reason: '...' }).expect(400);
  });
});
