import { randomUUID } from 'node:crypto';
import { addDays, colorHex, kyivDate, type Match } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let costumes: { id: number; title: string }[];

const from = addDays(kyivDate(), 40);
const to = from;
const bodyM = { height: 170, chest: 94, waist: 74, hips: 100 };

const http = () => request(test.app.getHttpServer());
const match = async (changes: object = {}) =>
  (
    await http()
      .post('/api/v1/matching')
      .send({ from, to, measurements: bodyM, ...changes })
      .expect(200)
  ).body.matches as Match[];
const hold = async (body: object, userId: string = randomUUID()) =>
  http()
    .post('/api/v1/bookings')
    .set('Authorization', `Bearer ${await test.token(userId)}`)
    .set('Idempotency-Key', randomUUID())
    .send({ from, to, ...body });
const idOf = (title: string) => costumes.find((costume) => costume.title === title)!.id;
const itemOf = (found: Match, name: string) => found.items.find((item) => item.name === name);

beforeAll(async () => {
  test = await startApp();
  costumes = await test.db.select().from(t.costumes);
});
afterEach(() => test.db.execute(sql`truncate bookings, outbox_events cascade`));
afterAll(() => test?.app.close());

describe('підбір образу', () => {
  it('пропонує не більше шести різних костюмів із причинами', async () => {
    const matches = await match();
    expect(matches).toHaveLength(6);
    expect(new Set(matches.map(({ costume }) => costume.id)).size).toBe(6);
    for (const { items, reasons, warnings } of matches) {
      expect(items.every(({ size }) => size === 'M' || size === 'ONE')).toBe(true);
      expect(reasons).toContain('Розмір відповідає вашим міркам');
      expect(warnings).toEqual([]);
    }
  });

  it('чесно каже, де річ не зовсім за мірками, а зовсім непридатних не показує', async () => {
    // Груди на 2 см більші за M, решта мірок із середини M.
    const [first] = await match({ measurements: { ...bodyM, chest: 100 } });
    expect(first!.warnings.join()).toMatch(/Розмір [ML] трохи не за мірками/);
    expect(await match({ measurements: { height: 210, chest: 150, waist: 150, hips: 160 } })).toEqual([]);
  });

  it('ставить вибрану тему вище, а інші позначає', async () => {
    const theme = (await test.db.select().from(t.themes))[1]!;
    const matches = await match({ theme: theme.slug });
    expect(matches[0]!.reasons).toContain('Відповідає вибраній темі');
    const isOther = matches.map(({ warnings }) => warnings.some((text) => text.startsWith('Інша тема')));
    expect(isOther).toEqual([...isOther].sort((a, b) => Number(a) - Number(b)));
  });

  it('вибирає потрібний колір', async () => {
    const matches = await match({ shade: colorHex('смарагдовий') });
    expect(matches[0]!.reasons.join()).toContain('Колір «');
    const gown = matches.find((found) => itemOf(found, 'Королівська сукня'))!;
    expect(itemOf(gown, 'Королівська сукня')!.color).toBe('смарагдовий');
    expect(gown.price.surcharge).toBe(7000);
  });

  it('розуміє будь-який відтінок палітри, а не лише точну назву', async () => {
    const [first] = await match({ shade: '#0b6b4a' });
    expect(first!.reasons.join()).toMatch(/Колір «(смарагдовий|зелений)»/);
    await http().post('/api/v1/matching').send({ from, to, size: 'M', shade: 'зелений' }).expect(400);
  });

  it('дотримується бюджету разом зі знижкою або попереджає про перевищення', async () => {
    const all = await match({ to: addDays(from, 4), withExtras: true });
    const budget = Math.min(...all.map(({ price }) => price.total));
    const strict = await match({ to: addDays(from, 4), withExtras: true, budget });
    expect(strict.length).toBeGreaterThan(0);
    expect(strict.every(({ price }) => price.total <= budget)).toBe(true);

    expect(await match({ budget: 100 })).toEqual([]);
    const soft = await match({ budget: 100, strictBudget: false });
    expect(soft[0]!.warnings.join()).toContain('Дорожче за бюджет');
  });

  it('не поєднує несумісні кольори й не пропонує зайнятих речей', async () => {
    const rules = await test.db.select().from(t.compatibilityRules);
    const types = new Map((await test.db.select().from(t.inventoryItems)).map((item) => [item.id, item.componentTypeId]));
    for (const color of ['срібний', 'золотий', 'смарагдовий', 'бордовий']) {
      for (const { items } of await match({ shade: colorHex(color), withExtras: true })) {
        const has = (type: number, itemColor: string) =>
          items.some((item) => types.get(item.id) === type && item.color === itemColor);
        expect(rules.some((rule) => has(rule.firstTypeId, rule.firstColor) && has(rule.secondTypeId, rule.secondColor))).toBe(
          false,
        );
      }
    }

    const tuxedo = idOf('Джентльмен у смокінгу');
    const before = await match({ shade: colorHex('чорний'), size: 'M' });
    expect(before.some(({ costume }) => costume.id === tuxedo)).toBe(true);
    expect((await hold({ costumeId: tuxedo, size: 'M' })).status).toBe(200);
    const after = await match({ measurements: undefined, size: 'M', shade: colorHex('чорний') });
    expect(after.some(({ costume }) => costume.id === tuxedo)).toBe(false);
  });

  it('вимагає розмір або мірки', async () => {
    await http().post('/api/v1/matching').send({ from, to }).expect(400);
  });
});

describe('бронювання підібраних речей', () => {
  it('резервує саме їх і за показаною ціною', async () => {
    const [best] = await match({ shade: colorHex('смарагдовий'), withExtras: true });
    const items = best!.items.map(({ id }) => id);
    const { status, body } = await hold({ costumeId: best!.costume.id, items });
    expect(status).toBe(200);
    expect(body.items.map((item: { id: number }) => item.id).sort()).toEqual([...items].sort());
    expect(body).toMatchObject({ totalPrice: best!.price.total, deposit: best!.price.deposit, size: 'M' });

    // Ті самі речі вдруге недоступні, хоча інші того ж розміру можуть бути вільні.
    const second = await hold({ costumeId: best!.costume.id, items });
    expect(second.status).toBe(409);
    expect(second.body.nearestFrom).toBe(addDays(to, 2));
  });

  it('відхиляє неповний, чужий або подвійний набір', async () => {
    const best = (await match({ shade: colorHex('смарагдовий') })).find((found) => itemOf(found, 'Королівська сукня'));
    const costumeId = best!.costume.id;
    const items = best!.items.map(({ id }) => id);
    const helmet = (await test.db.select().from(t.inventoryItems)).find((item) => item.code === 'SH-001')!;
    const extraDress = (await test.db.select().from(t.inventoryItems)).find((item) => item.code === 'D-001')!;
    expect(itemOf(best!, 'Королівська сукня')).toBeDefined();
    for (const wrong of [items.slice(1), [...items, helmet.id], [...items, extraDress.id], [...items, 999999]]) {
      expect((await hold({ costumeId, items: wrong })).status).toBe(400);
    }
    expect((await hold({ costumeId, items, size: 'M' })).status).toBe(400);
  });
});
