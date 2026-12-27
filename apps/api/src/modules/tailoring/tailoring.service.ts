import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  colorNameOf,
  addDays,
  FABRICS,
  garmentSize,
  audienceOf,
  GARMENTS,
  hasFabric,
  hasRole,
  kyivDate,
  rentalDays,
  tailoringPrice,
  type Discount,
  type PaymentMethod,
  type Profile,
  type RentalRules,
  type TailoringOffer,
  type TailoringOrder,
  type TailoringPart,
  type TailoringRequest,
  type TailoringStage,
  type TailoringStatus,
  type TailoringTerms,
} from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { sizeCharts } from '../../db/schema.js';
import { audit } from '../admin/audit.js';
import { deleteUnusedImages } from '../admin/unused-images.js';
import { resolveExceptions } from '../automation/exceptions.js';
import { calculatePrice } from '../booking/domain/pricing.js';
import { discountsJson } from '../booking/infrastructure/discounts.sql.js';
import { PostgresBookingTransaction, runTransaction } from '../booking/infrastructure/postgres-booking.store.js';
import { PostgresInventory } from '../inventory/infrastructure/postgres-inventory.js';
import { closestSize, type SizeChart } from '../matching/domain/fit.js';
import { recordEvent } from '../notifications/outbox.js';
import { recordPayment } from '../rental/payments.js';
import { checkPeriod, loadRules } from '../rules/rules.store.js';

/** Скільки заявок клієнт може мати на розгляді водночас. */
const MAX_OPEN_REQUESTS = 3;
const RENTAL_TERMS =
  'Мінімальний строк оренди: одна доба. Заставу повертаємо після огляду речей. Прати й чистити костюм не потрібно, це робимо ми.';

const orderColumns = (prepayDays: number) => sql`
  t.id::int as "id", t.status as "status", t.title as "title", t.audience as "audience", t.description as "description", t.wishes as "wishes",
  (select th.name from themes th where th.id = t.theme_id) as "theme",
  t.parts as "parts", t.measurements as "measurements", t.size as "size", t.photos as "photos",
  to_char(t.start_date, 'YYYY-MM-DD') as "startDate", to_char(t.end_date, 'YYYY-MM-DD') as "endDate",
  t.sewing_fee as "sewingFee", t.rent as "rent", t.deposit as "deposit", t.daily_price as "dailyPrice", t.note as "note",
  case when t.status = 'accepted' then
    to_char((t.status_changed_at at time zone 'Europe/Kyiv')::date + ${prepayDays}::int, 'YYYY-MM-DD')
  end as "prepayUntil",
  t.booking_id::int as "bookingId", t.costume_id::int as "costumeId",
  coalesce((select c.is_published from costumes c where c.id = t.costume_id), false) as "isPublished",
  json_build_object('fullName', p.full_name, 'email', p.email, 'phone', p.phone) as "customer", t.created_at as "createdAt"
  from tailoring_orders t join profiles p on p.id = t.customer_id`;

type LockedOrder = Pick<
  TailoringOrder,
  | 'id'
  | 'status'
  | 'title'
  | 'audience'
  | 'description'
  | 'parts'
  | 'size'
  | 'startDate'
  | 'endDate'
  | 'sewingFee'
  | 'rent'
  | 'dailyPrice'
  | 'deposit'
  | 'bookingId'
  | 'costumeId'
> & { customerId: string; themeId: number | null };

const link = (id: number) => `/manager/orders/${id}`;

/**
 * Костюм на замовлення: клієнт описує образ, майстер підтверджує ціну й строк,
 * костюм шиють, клієнт бере його в оренду першим, а потім він з'являється в каталозі.
 */
@Injectable()
export class TailoringService {
  private readonly logger = new Logger(TailoringService.name);

  constructor(@Inject(DB) private readonly db: Database) {}

  /** Кожне повне коло замовлень у майстерні відсуває строк ще на одне пошиття. */
  async terms(): Promise<Omit<TailoringTerms, 'canReadPhoto'>> {
    const rules = await loadRules(this.db);
    const { rows } = await this.db.execute<{ active: number; discounts: Discount[] }>(sql`
      select count(*)::int as active, ${discountsJson} as discounts from tailoring_orders where status in ('accepted', 'sewing', 'fitting')`);
    const rounds = 1 + Math.floor(rows[0]!.active / rules.tailoringCapacity);
    return { earliestDate: addDays(kyivDate(), rules.tailoringDays * rounds), discounts: rows[0]!.discounts };
  }

  async create(customer: Profile, request: TailoringRequest): Promise<TailoringOrder> {
    const rules = await loadRules(this.db);
    checkPeriod(rules, request.from, request.to);
    if (request.from <= kyivDate()) throw new BadRequestException('На сьогодні пошити костюм не встигнемо');
    const id = await this.db.transaction(async (tx) => {
      // Те саме блокування бере видалення акаунта. Подвійне натискання теж чекає тут.
      await tx.execute(sql`select 1 from profiles where id = ${customer.id} for no key update`);
      const { rows: open } = await tx.execute<{ count: number }>(sql`
        select count(*)::int as count from tailoring_orders
        where customer_id = ${customer.id} and status in ('review', 'offered')`);
      if (open[0]!.count >= MAX_OPEN_REQUESTS) {
        throw new ConflictException('У вас уже є кілька заявок на розгляді. Дочекайтеся відповіді або скасуйте одну з них.');
      }
      await this.checkTitle(tx, request.title);
      await this.checkPhotos(tx, request.photos, customer.id);
      let themeId: number | null = null;
      if (request.themeSlug !== null) {
        const { rows } = await tx.execute<{ id: number }>(
          sql`select id::int as id from themes where slug = ${request.themeSlug}`,
        );
        if (!rows[0]) throw new BadRequestException('Такої тематики немає');
        themeId = rows[0].id;
      }
      const charts = ((await tx.select().from(sizeCharts)) as SizeChart[]).filter(
        ({ size }) => audienceOf(size) === request.audience,
      );
      const price = tailoringPrice(request.parts, rules, request.audience);
      const rent = await this.rentFor(tx, price.dailyPrice, rentalDays(request.from, request.to));
      const { rows } = await tx.execute<{ id: number }>(sql`
        insert into tailoring_orders (
          customer_id, title, audience, description, wishes, theme_id, parts, measurements, size, photos,
          start_date, end_date, sewing_fee, rent, daily_price, deposit
        )
        values (
          ${customer.id}, ${request.title}, ${request.audience}, ${request.description}, ${request.wishes}, ${themeId},
          ${JSON.stringify(request.parts.map((part) => (part.shade ? { ...part, color: colorNameOf(part.shade) } : part)))}::jsonb, ${JSON.stringify(request.measurements)}::jsonb,
          ${closestSize(request.measurements, charts)}, ${JSON.stringify(request.photos)}::jsonb,
          ${request.from}, ${request.to}, ${price.sewingFee}, ${rent}, ${price.dailyPrice}, ${price.deposit}
        )
        returning id::int as id`);
      await this.notify(tx, rows[0]!.id, 'review');
      return rows[0]!.id;
    });
    return this.findOne(customer, id);
  }

  mine(customer: Profile): Promise<TailoringOrder[]> {
    return this.find(sql`t.customer_id = ${customer.id}`);
  }

  all(): Promise<TailoringOrder[]> {
    return this.find(sql`true`);
  }

  async findOne(user: Profile, id: number): Promise<TailoringOrder> {
    const scope = hasRole(user.role, 'manager') ? sql`true` : sql`t.customer_id = ${user.id}`;
    const [order] = await this.find(sql`t.id = ${id} and ${scope}`);
    if (!order) throw new NotFoundException('Такої заявки немає');
    return order;
  }

  /** Ціна й дата ті самі, що бачив клієнт: згода вже є. Інакше чекаємо на його відповідь. */
  async offer(manager: Profile, id: number, { sewingFee, startDate, note }: TailoringOffer): Promise<TailoringOrder> {
    await this.inOrder(id, async (tx, order) => {
      this.expect(order, ['review', 'offered']);
      const endDate = addDays(startDate, rentalDays(order.startDate, order.endDate) - 1);
      const rules = await loadRules(tx);
      checkPeriod(rules, startDate, endDate);
      if (startDate <= kyivDate()) throw new BadRequestException('Видача має бути щонайменше завтра');
      const isSame = order.status === 'review' && order.sewingFee === sewingFee && order.startDate === startDate;
      await tx.execute(sql`
        update tailoring_orders set sewing_fee = ${sewingFee}, start_date = ${startDate}, end_date = ${endDate}, note = ${note || null}
        where id = ${id}`);
      if (isSame) await this.accept(tx, order, rules);
      else await this.setStatus(tx, id, 'offered');
      await audit(
        tx,
        manager,
        `Пошиття №${id} «${order.title}»: ${isSame ? 'прийнято' : 'запропоновано іншу ціну або дату'}`,
        link(id),
      );
    });
    return this.findOne(manager, id);
  }

  async decline(manager: Profile, id: number, reason: string): Promise<TailoringOrder> {
    await this.inOrder(id, async (tx, order) => {
      this.expect(order, ['review', 'offered']);
      await tx.execute(sql`update tailoring_orders set note = ${reason} where id = ${id}`);
      await this.setStatus(tx, id, 'declined');
      await audit(tx, manager, `Пошиття №${id} «${order.title}»: відмовлено. ${reason}`, link(id));
    });
    return this.findOne(manager, id);
  }

  async answer(customer: Profile, id: number, answer: 'accept' | 'cancel'): Promise<TailoringOrder> {
    await this.inOrder(id, async (tx, order) => {
      if (order.customerId !== customer.id) throw new NotFoundException('Такої заявки немає');
      if (answer === 'cancel') {
        if (order.bookingId !== null) throw new ConflictException('Замовлення вже прийнято. Скасуйте бронь костюма.');
        this.expect(order, ['review', 'offered']);
        await this.setStatus(tx, id, 'cancelled');
        return;
      }
      this.expect(order, ['offered']);
      if (order.startDate <= kyivDate()) throw new ConflictException('Дата з пропозиції вже минула');
      await this.accept(tx, order, await loadRules(tx));
    });
    return this.findOne(customer, id);
  }

  /** Передоплата дорівнює доплаті за пошиття. Якщо клієнт уже сплатив її за бронню, удруге не беремо. */
  async start(manager: Profile, id: number, method: PaymentMethod): Promise<TailoringOrder> {
    await this.inOrder(id, async (tx, order) => {
      this.expect(order, ['accepted']);
      const { rows } = await tx.execute<{ paid: number }>(sql`
        select coalesce(sum(amount), 0)::int as paid from payments where booking_id = ${order.bookingId} and kind = 'rent'`);
      const amount = Math.max(0, order.sewingFee - rows[0]!.paid);
      await recordPayment(tx, manager, { bookingId: order.bookingId!, kind: 'rent', method, amount });
      await this.setStatus(tx, id, 'sewing');
      await audit(tx, manager, `Пошиття №${id} «${order.title}»: почали шити`, link(id));
    });
    return this.findOne(manager, id);
  }

  async setStage(manager: Profile, id: number, { status, photos }: TailoringStage): Promise<TailoringOrder> {
    await this.inOrder(id, async (tx, order) => {
      this.expect(order, status === 'fitting' ? ['sewing'] : ['sewing', 'fitting']);
      await this.setStatus(tx, id, status);
      if (status === 'ready') {
        await this.checkPhotos(tx, photos);
        for (const [position, url] of photos.entries()) {
          await tx.execute(sql`
            insert into media_assets (costume_id, kind, url, alt, position)
            values (${order.costumeId}, 'photo', ${url}, ${order.title}, ${position})`);
        }
        await tx.execute(sql`
          update inventory_items set condition = 'available'
          where condition = 'sewing' and id in (
            select inventory_item_id from inventory_allocations where booking_id = ${order.bookingId}
          )`);
        await resolveExceptions(tx, { bookingId: order.bookingId!, kinds: ['sewing'] }, 'Костюм готовий', manager);
      }
      await audit(
        tx,
        manager,
        `Пошиття №${id} «${order.title}»: ${status === 'ready' ? 'готово' : 'запрошено на примірку'}`,
        link(id),
      );
    });
    return this.findOne(manager, id);
  }

  /** Фонова робота: закриває заявки без відповіді чи оплати й показує в каталозі костюми після першої оренди. */
  async run(rules: RentalRules): Promise<void> {
    await this.each(
      sql`t.status in ('review', 'offered') and t.start_date <= (now() at time zone 'Europe/Kyiv')::date`,
      async (tx, order) => {
        if (order.status !== 'review' && order.status !== 'offered') return;
        await tx.execute(
          sql`update tailoring_orders set note = 'Дата видачі минула, а домовитися не встигли' where id = ${order.id}`,
        );
        await this.setStatus(tx, order.id, 'cancelled');
      },
    );
    await this.each(
      sql`t.status = 'accepted' and (t.status_changed_at at time zone 'Europe/Kyiv')::date + ${rules.tailoringPrepayDays}::int
        < (now() at time zone 'Europe/Kyiv')::date`,
      async (tx, order) => {
        if (order.status !== 'accepted') return;
        const reason = 'Пошиття не оплатили вчасно';
        await new PostgresBookingTransaction(tx).changeStatus(order.bookingId!, 'cancelled', { changedBy: null, reason });
        await new PostgresInventory(tx).release(order.bookingId!);
      },
    );
    await this.each(
      sql`t.status = 'ready' and t.published_at is null
        and exists (select 1 from bookings b where b.id = t.booking_id and b.status in ('returned', 'cancelled'))
        and not exists (
          select 1 from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
          where a.booking_id = t.booking_id and i.condition <> 'available'
        )`,
      async (tx, order) => {
        const { rowCount } = await tx.execute(sql`
          update tailoring_orders set published_at = now() where id = ${order.id} and published_at is null`);
        if (!rowCount) return;
        await tx.execute(sql`update costumes set is_published = true where id = ${order.costumeId}`);
        await audit(tx, null, `Костюм «${order.title}», пошитий на замовлення, показано в каталозі`, link(order.id));
        await this.notify(tx, order.id, 'published');
      },
    );
    await deleteUnusedImages(this.db);
  }

  /** Створює все, що потрібно для оренди: прихований костюм, його речі та підтверджену бронь. */
  private async accept(tx: DatabaseExecutor, { id }: Pick<LockedOrder, 'id'>, rules: RentalRules) {
    const order = await this.load(tx, id);
    await this.checkTitle(tx, order.title, id);
    const { rows: costumes } = await tx.execute<{ id: number }>(sql`
      insert into costumes (title, audience, description, rental_terms, daily_price, deposit, is_published)
      values (${order.title}, ${order.audience}, ${order.description}, ${RENTAL_TERMS}, ${order.dailyPrice}, ${order.deposit}, false)
      returning id::int as id`);
    const costumeId = costumes[0]!.id;
    if (order.themeId !== null) {
      await tx.execute(sql`insert into costume_themes (costume_id, theme_id) values (${costumeId}, ${order.themeId})`);
    }
    const { rows: bookings } = await tx.execute<{ id: number }>(sql`
      insert into bookings (
        customer_id, costume_id, size, start_date, end_date, status, total_price, sewing_fee, deposit, free_cancel_days, late_cancel_percent
      )
      values (
        ${order.customerId}, ${costumeId}, ${order.size}, ${order.startDate}, ${order.endDate}, 'confirmed',
        ${order.rent + order.sewingFee}, ${order.sewingFee}, ${order.deposit}, ${rules.freeCancelDays}, ${rules.lateCancelPercent}
      )
      returning id::int as id`);
    const bookingId = bookings[0]!.id;
    await tx.execute(sql`insert into booking_status_history (booking_id, status) values (${bookingId}, 'confirmed')`);

    const items: { id: number }[] = [];
    for (const [index, part] of order.parts.entries())
      items.push({ id: await this.createItem(tx, order, costumeId, part, index + 1) });
    await new PostgresInventory(tx).allocate(bookingId, items, order.startDate, order.endDate);
    await tx.execute(sql`update tailoring_orders set costume_id = ${costumeId}, booking_id = ${bookingId} where id = ${id}`);
    await this.setStatus(tx, id, 'accepted');
  }

  /** Кожна річ має власний вид, щоб її не підмінили схожою з іншого костюма. */
  private async createItem(tx: DatabaseExecutor, order: LockedOrder, costumeId: number, part: TailoringPart, number: number) {
    const code = `T${order.id}-${number}`;
    const name = GARMENTS[part.garment].label;
    const { rows: types } = await tx.execute<{ id: number }>(sql`
      insert into component_types (slug, name) values (${`tailored-${order.id}-${number}`}, ${`${name} «${order.title}»`})
      returning id::int as id`);
    const typeId = types[0]!.id;
    await tx.execute(sql`insert into kit_requirements (costume_id, component_type_id) values (${costumeId}, ${typeId})`);
    const { rows: items } = await tx.execute<{ id: number }>(sql`
      insert into inventory_items (code, component_type_id, name, size, color, daily_price, condition)
      values (
        ${code}, ${typeId}, ${[name, hasFabric(part.garment) && FABRICS[part.fabric].label, part.shade].filter(Boolean).join(', ')}, ${garmentSize(part.garment, order.size)}, ${part.color},
        ${Math.round(order.dailyPrice / order.parts.length)}, 'sewing'
      )
      returning id::int as id`);
    return items[0]!.id;
  }

  private async checkTitle(tx: DatabaseExecutor, title: string, ownId = 0) {
    const { rows } = await tx.execute(sql`
      select 1 from costumes where lower(title) = lower(${title})
      union all
      select 1 from tailoring_orders
      where lower(title) = lower(${title}) and id <> ${ownId} and status in ('review', 'offered')`);
    if (rows.length > 0) throw new ConflictException('Костюм із такою назвою вже є. Придумайте іншу.');
  }

  /** ownerId: клієнт додає лише фото, які завантажив сам. */
  private async checkPhotos(tx: DatabaseExecutor, photos: string[], ownerId?: string) {
    for (const url of photos) {
      const { rows } = await tx.execute(sql`
        select 1 from uploaded_images
        where id = ${url.split('/').at(-1)} and mime_type like 'image/%' and ${ownerId ? sql`owner_id = ${ownerId}` : sql`true`}`);
      if (rows.length === 0) throw new BadRequestException('Фото не знайдено. Завантажте його ще раз.');
    }
  }

  private async rentFor(tx: DatabaseExecutor, dailyPrice: number, days: number): Promise<number> {
    const { rows } = await tx.execute<{ discounts: Discount[] }>(sql`select ${discountsJson} as "discounts"`);
    return calculatePrice({
      days,
      costumeDailyPrice: dailyPrice,
      extrasDailyPrices: [],
      deposit: 0,
      discounts: rows[0]!.discounts,
    }).total;
  }

  private expect({ status }: LockedOrder, allowed: TailoringStatus[]) {
    if (!allowed.includes(status)) throw new ConflictException('Стан замовлення вже змінився. Оновіть сторінку.');
  }

  private async setStatus(tx: DatabaseExecutor, id: number, status: TailoringStatus) {
    await tx.execute(sql`update tailoring_orders set status = ${status}, status_changed_at = now() where id = ${id}`);
    await this.notify(tx, id, status);
  }

  private notify(tx: DatabaseExecutor, tailoringId: number, status: TailoringStatus | 'published') {
    return recordEvent(tx, 'tailoring.changed', { tailoringId, status });
  }

  private async load(tx: DatabaseExecutor, id: number): Promise<LockedOrder> {
    const { rows } = await tx.execute<LockedOrder>(sql`
      select id::int as "id", customer_id as "customerId", status, title, audience, description, theme_id::int as "themeId", parts, size,
        to_char(start_date, 'YYYY-MM-DD') as "startDate", to_char(end_date, 'YYYY-MM-DD') as "endDate",
        sewing_fee as "sewingFee", rent, daily_price as "dailyPrice", deposit,
        booking_id::int as "bookingId", costume_id::int as "costumeId"
      from tailoring_orders where id = ${id}`);
    if (!rows[0]) throw new NotFoundException('Такої заявки немає');
    return rows[0];
  }

  /** Спершу бронь, потім замовлення: у такому самому порядку їх блокує скасування броні. */
  private inOrder(id: number, work: (tx: DatabaseExecutor, order: LockedOrder) => Promise<void>): Promise<void> {
    return runTransaction(this.db, async (tx) => {
      await tx.execute(sql`
        select 1 from bookings where id = (select booking_id from tailoring_orders where id = ${id}) for update`);
      await tx.execute(sql`select 1 from tailoring_orders where id = ${id} for update`);
      await work(tx, await this.load(tx, id));
    });
  }

  /** Збій в одному замовленні не зупиняє решту. */
  private async each(where: SQL, work: (tx: DatabaseExecutor, order: LockedOrder) => Promise<void>) {
    const { rows } = await this.db.execute<{ id: number }>(sql`
      select t.id::int as id from tailoring_orders t where ${where} order by t.id limit 100`);
    for (const { id } of rows) {
      try {
        await this.inOrder(id, work);
      } catch (error) {
        this.logger.error(`Пошиття №${id}: автоматичне опрацювання не вдалося`, error);
      }
    }
  }

  private async find(where: SQL): Promise<TailoringOrder[]> {
    const { tailoringPrepayDays } = await loadRules(this.db);
    const { rows } = await this.db.execute<TailoringOrder>(sql`
      select ${orderColumns(tailoringPrepayDays)} where ${where} order by t.id desc limit 200`);
    return rows;
  }
}
