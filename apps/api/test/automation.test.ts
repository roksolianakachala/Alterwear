import { randomUUID } from 'node:crypto';
import {
  addDays,
  DEFAULT_RULES,
  kyivDate,
  type Availability,
  type Booking,
  type ExceptionsPage,
  type LogPage,
  type ManagerBookingDetails,
  type Overview,
  type PeriodCheck,
  type RentalRules,
  type ReplacementOption,
} from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../src/db/schema.js';
import { WorkflowService } from '../src/modules/automation/workflow.service.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { evaluate } from '../src/modules/rules/domain/rule-engine.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
let dressId: number;
let spaceId: number;
let admin: Awaited<ReturnType<typeof as>>;
const today = kyivDate();
const soon = addDays(today, 2);

async function as(userId: string = randomUUID()) {
  const auth = `Bearer ${await test.token(userId)}`;
  const send = (method: 'get' | 'post' | 'put' | 'patch', path: string, body?: object) =>
    request(test.app.getHttpServer())[method](`/api/v1${path}`).set('Authorization', auth).send(body);
  const hold = async (body: object) =>
    (await send('post', '/bookings', body).set('Idempotency-Key', randomUUID()).expect(200)).body as Booking;
  return { send, hold };
}
const setRules = (changes: Partial<RentalRules>) =>
  admin.send('put', '/admin/business-rules', { ...DEFAULT_RULES, ...changes }).expect(200);
const setCondition = (id: number, condition: 'available' | 'cleaning' | 'repair' | 'retired') =>
  test.db.update(t.inventoryItems).set({ condition }).where(eq(t.inventoryItems.id, id));
const run = () => test.app.get(WorkflowService).run();
const openCases = async () => ((await admin.send('get', '/manager/exceptions').expect(200)).body as ExceptionsPage).items;
const details = async (id: number) =>
  (await admin.send('get', `/manager/bookings/${id}`).expect(200)).body as ManagerBookingDetails;

/** Королівська сукня: на розмір M є дві сукні різного кольору. */
async function booked(from = soon, to = from, costumeId = dressId) {
  const client = await as();
  const { id } = await client.hold({ costumeId, size: 'M', from, to });
  const { body } = await client.send('post', `/bookings/${id}/confirm`).expect(200);
  const see = async () => (await client.send('get', `/bookings/${id}`).expect(200)).body as Booking;
  return { client, id, booking: body as Booking, see };
}

beforeAll(async () => {
  test = await startApp();
  const costumes = await test.db.select().from(t.costumes);
  const idOf = (title: string) => costumes.find((costume) => costume.title === title)!.id;
  dressId = idOf('Королівська маскарадна сукня');
  spaceId = idOf('Космічна дослідниця');
  const id = randomUUID();
  await test.db.insert(t.profiles).values({ id, email: 'boss@example.com', role: 'admin' });
  admin = await as(id);
});
afterEach(async () => {
  await test.db.execute(sql`truncate bookings, outbox_events, notifications, audit_log, business_rules cascade`);
  await test.db.update(t.inventoryItems).set({ condition: 'available' });
});
afterAll(() => test?.app.close());

describe('рушій правил', () => {
  it('збирає всі порушення, а відмова важливіша за розгляд', () => {
    const rules = [
      { text: 'Перше', onFail: 'review' as const, check: (n: number) => (n > 1 ? null : 'мало') },
      { text: 'Друге', onFail: 'refuse' as const, check: (n: number) => (n > 0 ? null : 'порожньо') },
    ];
    expect(evaluate(rules, 2)).toMatchObject({ verdict: 'accept', reasons: [] });
    expect(evaluate(rules, 1)).toMatchObject({ verdict: 'review', reasons: ['мало'] });
    expect(evaluate(rules, 0)).toMatchObject({ verdict: 'refuse', reasons: ['мало', 'порожньо'] });
  });
});

describe('правила прокату', () => {
  it('змінює лише адміністратор, а журнал показує, що саме', async () => {
    const client = await as();
    await client.send('put', '/admin/business-rules', DEFAULT_RULES).expect(403);
    await admin.send('put', '/admin/business-rules', { ...DEFAULT_RULES, minRentalDays: 5, maxRentalDays: 3 }).expect(400);
    await setRules({ holdMinutes: 30, maxRentalDays: 5 });
    expect((await client.send('get', '/rules').expect(200)).body).toEqual({
      ...DEFAULT_RULES,
      holdMinutes: 30,
      maxRentalDays: 5,
    });
    const { items } = (await admin.send('get', '/admin/log').expect(200)).body as LogPage;
    expect(items[0]!.text).toBe('Змінено правила прокату. резерв, хв: 15 → 30; найбільший строк, діб: 14 → 5');

    const order = { costumeId: dressId, size: 'M', from: soon };
    expect((await client.hold({ ...order, to: addDays(soon, 4) })).holdSecondsLeft).toBeGreaterThan(29 * 60);
    const { body } = await client.send('post', '/bookings/quote', { ...order, to: addDays(soon, 5) }).expect(400);
    expect(body.message).toBe('Оренда триває не довше 5 днів');
  });

  it('підготовка й чищення розширюють зайнятий період', async () => {
    await setRules({ preparationDays: 1, cleaningDays: 2 });
    const from = addDays(today, 20);
    await booked(from, from, spaceId);
    const { body } = await admin
      .send('get', `/costumes/${spaceId}/availability?size=M&from=${addDays(from, -6)}&to=${addDays(from, 6)}`)
      .expect(200);
    const busy = (body as Availability).days.filter(({ status }) => status === 'busy').map(({ date }) => date);
    expect(busy).toEqual([-3, -2, -1, 0, 1, 2, 3].map((offset) => addDays(from, offset)));
  });
});

describe('автоматичне підтвердження', () => {
  it('записує всі перевірки в журнал', async () => {
    const { id, booking } = await booked();
    expect(booking.status).toBe('confirmed');
    const { decisions, history } = await details(id);
    expect(decisions[0]).toMatchObject({ actor: null, text: `Бронь №${id}: підтверджено автоматично` });
    expect(decisions[0]!.details).toHaveLength(6);
    expect(decisions[0]!.details.every(({ passed }) => passed)).toBe(true);
    expect(history.at(-1)).toMatchObject({ status: 'confirmed', changedBy: null });
    expect(await openCases()).toEqual([]);
  });

  it('на 10 одночасних підтверджень змінює статус один раз', async () => {
    const client = await as();
    const { id } = await client.hold({ costumeId: dressId, size: 'M', from: soon, to: soon });
    const responses = await Promise.all(Array.from({ length: 10 }, () => client.send('post', `/bookings/${id}/confirm`)));
    expect(responses.map(({ body }) => body.status)).toEqual(Array(10).fill('confirmed'));
    const rows = await test.db.select().from(t.bookingStatusHistory).where(eq(t.bookingStatusHistory.bookingId, id));
    expect(rows.map(({ status }) => status)).toEqual(['hold', 'confirmed']);
  });

  it('не підтверджує, якщо річ зламалася під час резерву, і пояснює чому', async () => {
    const client = await as();
    const hold = await client.hold({ costumeId: spaceId, size: 'M', from: soon, to: soon });
    await setCondition(hold.items[0]!.id, 'repair');
    const { body } = await client.send('post', `/bookings/${hold.id}/confirm`).expect(409);
    expect(body.reasons).toEqual(['Скафандр: у ремонті']);
    expect((await client.send('get', `/bookings/${hold.id}`)).body.status).toBe('hold');
    // Відмова нічого не залишає по собі: резерв іще в клієнта.
    expect(await openCases()).toEqual([]);

    await setCondition(hold.items[0]!.id, 'available');
    expect((await client.send('post', `/bookings/${hold.id}/confirm`).expect(200)).body.status).toBe('confirmed');
  });

  it('просить згоду, якщо зламану річ можна замінити лише іншою', async () => {
    const client = await as();
    const hold = await client.hold({ costumeId: dressId, size: 'M', from: soon, to: soon });
    const dress = hold.items.find(({ name }) => name === 'Королівська сукня')!;
    await setCondition(dress.id, 'repair');
    const waiting = (await client.send('post', `/bookings/${hold.id}/confirm`).expect(200)).body as Booking;
    expect(waiting.status).toBe('hold');
    expect(waiting.replacements).toMatchObject([{ status: 'pending', oldItem: { id: dress.id } }]);
    await client.send('patch', `/replacements/${waiting.replacements[0]!.id}`, { status: 'accepted' }).expect(200);
    const done = (await client.send('post', `/bookings/${hold.id}/confirm`).expect(200)).body as Booking;
    expect(done.status).toBe('confirmed');
    expect(done.items.map(({ id }) => id)).toContain(waiting.replacements[0]!.newItem.id);
  });

  it('нестандартну бронь передає працівнику, а коли причина зникає, підтверджує сама', async () => {
    await setRules({ autoConfirm: false });
    const { id, booking, see } = await booked();
    expect(booking).toMatchObject({ status: 'pending', statusReason: 'Автоматичне підтвердження вимкнено' });
    await run();
    const cases = await openCases();
    expect(cases).toMatchObject([{ kind: 'confirmation', bookingId: id }]);
    await admin.send('post', `/manager/exceptions/${cases[0]!.id}/resolve`, { resolution: '' }).expect(400);

    await setRules({});
    await run();
    expect((await see()).status).toBe('confirmed');
    expect(await openCases()).toEqual([]);
  });

  it('стару бронь «Чекає на менеджера» система опрацьовує сама', async () => {
    const good = await booked();
    const old = await booked(addDays(today, 10));
    await test.db.update(t.bookings).set({ status: 'pending', freeCancelDays: null, lateCancelPercent: null });
    await test.db
      .update(t.bookings)
      .set({ startDate: addDays(today, -5), endDate: addDays(today, -5) })
      .where(eq(t.bookings.id, old.id));
    await run();
    expect((await good.see()).status).toBe('confirmed');
    expect(await old.see()).toMatchObject({ status: 'cancelled', cancelFee: 0, statusReason: 'Строк оренди минув' });
  });
});

describe('автоматична заміна', () => {
  it('таку саму річ міняє мовчки, іншу лише за згодою клієнта', async () => {
    const { id, booking, client, see } = await booked();
    const crown = booking.items.find(({ size }) => size === 'ONE')!;
    const [original] = await test.db.select().from(t.inventoryItems).where(eq(t.inventoryItems.id, crown.id));
    const [twin] = await test.db.select().from(t.inventoryItems).where(eq(t.inventoryItems.code, `${original!.code}B`));
    await setCondition(crown.id, 'retired');
    await run();
    const swapped = await see();
    expect(swapped.items.map((item) => item.id)).toContain(twin!.id);
    expect(swapped.totalPrice).toBe(booking.totalPrice);
    await test.db.update(t.inventoryItems).set({ condition: 'retired' }).where(eq(t.inventoryItems.id, twin!.id));

    const dress = booking.items.find(({ name }) => name === 'Королівська сукня')!;
    await setCondition(dress.id, 'repair');
    await run();
    await run();
    const asked = (await see()).replacements.filter(({ status }) => status === 'pending');
    const proposal = asked.find(({ oldItem }) => oldItem.id === dress.id)!;
    expect(proposal.priceDiff).toBeLessThanOrEqual(0);
    await client.send('patch', `/replacements/${proposal.id}`, { status: 'declined' }).expect(200);
    await run();
    expect((await openCases()).filter(({ text }) => text.includes('клієнт відмовився'))).toHaveLength(1);
    expect((await details(id)).decisions.length).toBeGreaterThan(2);
  });

  it('коли заміни немає, передає випадок працівнику й закриває його, щойно річ полагодили', async () => {
    const { booking } = await booked(soon, soon, spaceId);
    await setCondition(booking.items[0]!.id, 'repair');
    await run();
    await run();
    expect(await openCases()).toMatchObject([{ kind: 'replacement', text: expect.stringContaining('у ремонті') }]);
    await test.app.get(NotificationsService).processEvents();
    expect((await admin.send('get', '/me/notifications')).body.items).toMatchObject([{ title: 'Потрібне ваше рішення' }]);
    await setCondition(booking.items[0]!.id, 'available');
    await run();
    expect(await openCases()).toEqual([]);
  });

  it('не поспішає міняти річ, яку встигнуть полагодити', async () => {
    const { booking, see } = await booked(addDays(today, 30));
    await setCondition(booking.items[0]!.id, 'repair');
    await run();
    expect((await see()).replacements).toEqual([]);
    expect(await openCases()).toEqual([]);
  });

  it('клієнт сам вибирає сумісну річ, а ціна одразу перераховується', async () => {
    const { client, id, booking } = await booked();
    const dress = booking.items.find(({ name }) => name === 'Королівська сукня')!;
    const path = `/bookings/${id}/items/${dress.id}/replacements`;
    await (await as()).send('get', path).expect(404);
    const options = (await client.send('get', path).expect(200)).body as ReplacementOption[];
    expect(options.every(({ conflict }) => conflict === null)).toBe(true);
    const [option] = options;
    const body = { kind: 'replacement', itemId: dress.id, newItemId: option!.id };
    const changed = (await client.send('post', `/bookings/${id}/requests`, body).expect(200)).body as Booking;
    expect(changed.items.map((item) => item.id)).toContain(option!.id);
    expect(changed.totalPrice).toBe(booking.totalPrice + option!.priceDiff);
    expect(await openCases()).toEqual([]);
  });

  it('мовчання клієнта помічає працівник', async () => {
    const { booking } = await booked();
    const dress = booking.items.find(({ name }) => name === 'Королівська сукня')!;
    await setCondition(dress.id, 'repair');
    await run();
    expect(await openCases()).toEqual([]);
    await test.db.update(t.replacementRequests).set({ createdAt: new Date(Date.now() - 25 * 3_600_000) });
    await run();
    expect((await openCases()).map(({ text }) => text)).toEqual(['Королівська сукня: клієнт не відповів на пропозицію заміни']);
  });
});

describe('життєвий цикл', () => {
  it('коротке продовження погоджує сама, довге передає працівнику', async () => {
    const { client, id, booking } = await booked();
    const extend = async (days: number) =>
      (await client.send('post', `/bookings/${id}/requests`, { kind: 'extension', endDate: addDays(soon, days) }).expect(200))
        .body as Booking;
    const longer = await extend(2);
    expect(longer).toMatchObject({ endDate: addDays(soon, 2), requests: [{ status: 'accepted' }] });
    expect(longer.totalPrice).toBe(booking.totalPrice + longer.requests[0]!.extraPrice!);

    const asked = await extend(12);
    expect(asked).toMatchObject({ endDate: addDays(soon, 2), requests: [{ status: 'pending' }, { status: 'accepted' }] });
    expect(await openCases()).toMatchObject([{ kind: 'extension', bookingId: id }]);
    await admin
      .send('patch', `/requests/${asked.requests[0]!.id}`, { status: 'declined', answer: 'Готуємо до свята' })
      .expect(200);
    expect(await openCases()).toEqual([]);
  });

  it('закриває незабрану бронь із платою, а запізнення передає працівнику', async () => {
    const missed = await booked(today);
    const late = await booked(addDays(today, 3));
    const past = { startDate: addDays(today, -3), endDate: addDays(today, -2) };
    await test.db.update(t.bookings).set(past);
    await test.db.update(t.bookings).set({ status: 'issued' }).where(eq(t.bookings.id, late.id));
    await run();
    await run();
    const closed = await missed.see();
    expect(closed).toMatchObject({ status: 'cancelled', cancelFee: Math.round(closed.totalPrice * 0.2) });
    const { rentDue } = await details(missed.id);
    expect(rentDue).toBe(closed.cancelFee);
    expect(await openCases()).toMatchObject([{ kind: 'overdue', bookingId: late.id }]);
    const { lateFee, deposit, totalPrice } = await details(late.id);
    expect(lateFee).toBe(Math.min(deposit, Math.round((totalPrice / 2) * 2)));
  });

  it('збій в одній броні не зупиняє інших', async () => {
    const broken = await booked();
    const good = await booked(addDays(today, 10));
    await test.db.update(t.bookings).set({ status: 'pending' });
    // Без речей обмеження «комплект повний» не пройде, а решта броней піде далі.
    await test.db.delete(t.inventoryAllocations).where(eq(t.inventoryAllocations.bookingId, broken.id));
    await run();
    expect((await good.see()).status).toBe('confirmed');
    expect(await openCases()).toMatchObject([{ kind: 'confirmation', bookingId: broken.id }]);
  });
});

describe('календар', () => {
  const calendar = async (query: string, costumeId = dressId) =>
    (await admin.send('get', `/costumes/${costumeId}/availability?size=M&${query}`).expect(200)).body as Availability;
  const check = async (body: object) =>
    (await admin.send('post', '/availability/check', { costumeId: dressId, size: 'M', ...body }).expect(200)).body as PeriodCheck;
  const statusOf = ({ days }: Availability, date: string) => days.find((day) => day.date === date)!.status;

  it('розрізняє вільні, часткові, зайняті та закриті дні', async () => {
    const day = addDays(today, 20);
    const { booking } = await booked(day);
    const dress = booking.items.find(({ name }) => name === 'Королівська сукня')!;
    const [item] = await test.db.select().from(t.inventoryItems).where(eq(t.inventoryItems.id, dress.id));
    const range = `from=${addDays(today, -1)}&to=${addDays(today, 40)}`;

    const chosen = await calendar(`${range}&choices=${item!.componentTypeId}:${encodeURIComponent(dress.color)}`);
    expect(statusOf(chosen, addDays(today, -1))).toBe('closed');
    expect(statusOf(chosen, addDays(day, 5))).toBe('free');
    expect(statusOf(chosen, day)).not.toBe('free');
    const part = chosen.parts.find(({ componentId }) => componentId === item!.componentTypeId)!;
    expect(part.alternativeDates).toContain(day);
    expect(JSON.stringify(chosen)).not.toMatch(/customer|booking|email/i);

    // День видачі вибрано: довші за дозволений строк дні закриті.
    const fromStart = await calendar(`${range}&start=${addDays(today, 2)}`);
    expect(statusOf(fromStart, addDays(today, 15))).toBe('free');
    expect(statusOf(fromStart, addDays(today, 16))).toBe('closed');
  });

  it('для зайнятого періоду радить дати, розміри й костюми', async () => {
    const day = addDays(today, 20);
    await booked(day, addDays(day, 1), spaceId);
    const wish = { costumeId: spaceId, from: day, to: day };
    const busy = await check(wish);
    expect(busy.status).toBe('busy');
    expect(busy.parts.map(({ status, note }) => [status, note])).toEqual([
      ['busy', 'Зайнято на ці дати'],
      ['free', 'Вільно'],
    ]);
    // Найближчі: за добу чищення до видачі та після повернення.
    expect(busy.nearest).toEqual([-3, -2, 3].map((offset) => addDays(day, offset)));
    // Скафандр кожного розміру свій, а запасний шолом підходить до всіх.
    expect(busy.variants.map(({ size }) => size).sort()).toEqual(['L', 'S']);
    expect(busy.costumes.length).toBeGreaterThan(0);
    expect(await check({ ...wish, from: busy.nearest[0], to: busy.nearest[0] })).toMatchObject({ status: 'free', nearest: [] });
  });

  it.each([
    ['дорослих', false, 'M'],
    ['дітей', true, '140-146'],
  ])('сукні різного кольору бронюються на ті самі дати окремо: для %s', async (_, isChild, size) => {
    const [costume] = await test.db
      .select()
      .from(t.costumes)
      .where(isChild ? eq(t.costumes.adultId, dressId) : eq(t.costumes.id, dressId));
    const costumeId = costume!.id;
    const day = addDays(today, 20);
    const rows = await test.db
      .select({ componentId: t.kitRequirements.componentTypeId, slug: t.componentTypes.slug })
      .from(t.kitRequirements)
      .innerJoin(t.componentTypes, eq(t.componentTypes.id, t.kitRequirements.componentTypeId))
      .where(eq(t.kitRequirements.costumeId, costumeId));
    const idOf = (slug: string) => rows.find((row) => row.slug.endsWith(slug))!.componentId;
    const gown = (color: string) => ({ componentId: idOf('gown-royal'), color });
    const period = { costumeId, size, from: day, to: day };
    const statusFor = async (choices: object[]) =>
      (await admin.send('post', '/availability/check', { ...period, choices }).expect(200)).body as PeriodCheck;
    const book = async (choices: object[]) => {
      const { body } = await admin.send('post', '/looks/compose', { ...period, choices }).expect(200);
      expect(body.problems).toEqual([]);
      const items = body.look.items as { id: number }[];
      return (await as()).hold({ costumeId, from: day, to: day, items: items.map(({ id }) => id) });
    };

    const green = await book([gown('смарагдовий')]);
    expect(green.items.find(({ name }) => /королівська/i.test(name))!.color).toBe('смарагдовий');
    expect((await statusFor([gown('бордовий')])).status).toBe('free');
    const taken = await statusFor([gown('смарагдовий')]);
    expect(taken.status).toBe('alternative');
    expect(taken.parts[0]).toMatchObject({ status: 'alternative', note: 'Є в іншому кольорі: бордовий' });
    await book([gown('бордовий')]);
    expect((await statusFor([gown('бордовий')])).status).toBe('busy');
  });

  it('називає плащ, коли сукня вільна, а до неї лишився тільки несумісний', async () => {
    const day = addDays(today, 20);
    const black = await test.db.select().from(t.inventoryItems).where(sql`code in ('P-001', 'P-001B')`);
    const [gown] = await test.db.select().from(t.inventoryItems).where(sql`code like 'D-%' and color = 'смарагдовий'`);
    for (const { id } of black) await setCondition(id, 'cleaning');
    const wish = { from: day, to: day, choices: [{ componentId: gown!.componentTypeId, color: gown!.color }] };
    const { status, parts } = await check(wish);
    expect(status).toBe('alternative');
    expect(parts.find(({ componentId }) => componentId === black[0]!.componentTypeId)).toMatchObject({
      status: 'busy',
      note: 'Вільний лише бордовий колір. Смарагдова сукня губиться поруч із бордовим',
    });
  });

  it('радить інший колір або сусідній розмір із ціною', async () => {
    const dresses = await test.db
      .select()
      .from(t.inventoryItems)
      .where(sql`code like 'D-%' and size = 'M'`)
      .orderBy(t.inventoryItems.code);
    const [first] = dresses;
    const choices = [{ componentId: first!.componentTypeId, color: first!.color }];
    await setCondition(first!.id, 'repair');
    const wish = { from: soon, to: soon, choices };
    const other = await check(wish);
    expect(other.status).toBe('alternative');
    expect(other.variants[0]!.changes[0]).toContain(`замість ${first!.color}`);
    expect(other.variants[0]!.price.total).toBeGreaterThan(0);

    // Лишилися смарагдова сукня й бордовий плащ, а вони не поєднуються: пропонувати такий комплект не можна.
    await test.db.execute(sql`update inventory_items set condition = 'repair' where code like 'P-%' and color <> 'бордовий'`);
    await setCondition(dresses.find(({ color }) => color === 'бордовий')!.id, 'repair');
    const clash = await check({ from: soon, to: soon });
    expect(clash).toMatchObject({ status: 'busy', reasons: ['Вільні речі не поєднуються між собою'] });
    expect(clash.variants.every(({ size }) => size !== 'M')).toBe(true);
    const order = { costumeId: dressId, size: 'M', from: soon, to: soon };
    expect((await admin.send('post', '/bookings/quote', order).expect(200)).body.price).toBeNull();
    await test.db.update(t.inventoryItems).set({ condition: 'available' });

    for (const { id } of dresses) await setCondition(id, 'repair');
    const none = await check(wish);
    expect(none.status).toBe('busy');
    expect(none.variants.map(({ size }) => size).sort()).toEqual(['L', 'S']);
  });
});

it('огляд показує, що зробила система', async () => {
  await booked();
  await (await as()).send('get', '/manager/overview').expect(403);
  const { body } = await admin.send('get', '/manager/overview').expect(200);
  expect(body as Overview).toMatchObject({ openExceptions: 0, automation: { confirmedAuto: 1, confirmedManually: 0 } });
  expect(body.decisions[0].actor).toBeNull();
});
