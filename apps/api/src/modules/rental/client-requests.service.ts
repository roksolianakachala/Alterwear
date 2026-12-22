import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  addDays,
  hasRole,
  kyivDate,
  MAX_RENTAL_DAYS,
  rentalDays,
  type ClientRequestDecision,
  type Discount,
  type ExtensionOptions,
  type NewClientRequest,
  type Profile,
} from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { calculatePrice } from '../booking/domain/pricing.js';
import { discountsJson } from '../booking/infrastructure/discounts.sql.js';
import { occupiedPeriod } from '../inventory/infrastructure/availability.sql.js';
import { PostgresInventory } from '../inventory/infrastructure/postgres-inventory.js';
import { recordEvent } from '../notifications/outbox.js';
import { RentalService, type LockedBooking } from './rental.service.js';

type PendingRequest = { kind: 'extension' | 'replacement'; status: string; endDate: string | null; extraPrice: number | null };

/** Прохання клієнта щодо вже оформленої броні. */
@Injectable()
export class ClientRequestsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(RentalService) private readonly rental: RentalService,
  ) {}

  /** Дні поспіль після кінця оренди, поки всі речі комплекту вільні. */
  async extensionOptions(user: Profile, bookingId: number): Promise<ExtensionOptions> {
    let options: ExtensionOptions = [];
    await this.rental.inBooking(bookingId, async (tx, booking) => {
      this.checkOwner(user, booking);
      options = this.canExtend(booking) ? await this.freeDays(tx, booking) : [];
    });
    return options;
  }

  async create(user: Profile, bookingId: number, request: NewClientRequest): Promise<void> {
    await this.rental.inBooking(bookingId, async (tx, booking) => {
      this.checkOwner(user, booking);
      const { rows } = await tx.execute(sql`
        select 1 from client_requests where booking_id = ${bookingId} and kind = ${request.kind} and status = 'pending'`);
      if (rows.length > 0) throw new ConflictException('Попереднє прохання ще розглядає менеджер');

      if (request.kind === 'extension') {
        if (!this.canExtend(booking)) throw new ConflictException('Цю оренду вже не можна продовжити');
        const option = (await this.freeDays(tx, booking)).find(({ endDate }) => endDate === request.endDate);
        if (!option) throw new ConflictException('До цієї дати продовжити не вийде: речі вже заброньовані');
        await tx.execute(sql`
          insert into client_requests (booking_id, kind, end_date, extra_price, comment)
          values (${bookingId}, 'extension', ${option.endDate}, ${option.extraPrice}, ${request.comment})`);
      } else {
        if (booking.status !== 'pending' && booking.status !== 'confirmed') {
          throw new ConflictException('Замінити річ можна лише до видачі');
        }
        const { rowCount } = await tx.execute(sql`
          insert into client_requests (booking_id, kind, item_id, comment)
          select a.booking_id, 'replacement', a.inventory_item_id, ${request.comment} from inventory_allocations a
          where a.booking_id = ${bookingId} and a.inventory_item_id = ${request.itemId}`);
        if (!rowCount) throw new BadRequestException('Такої речі у броні немає');
      }
      await recordEvent(tx, 'request.created', { bookingId, kind: request.kind });
    });
  }

  /** Повертає номер броні. */
  async decide(user: Profile, id: number, { status, answer }: ClientRequestDecision): Promise<number> {
    const { rows } = await this.db.execute<{ bookingId: number }>(sql`
      select booking_id::int as "bookingId" from client_requests where id = ${id}`);
    if (!rows[0]) throw new NotFoundException('Такого прохання немає');
    const { bookingId } = rows[0];

    await this.rental.inBooking(bookingId, async (tx, booking) => {
      const isOwner = booking.customerId === user.id;
      if (!isOwner && !hasRole(user.role, 'manager')) throw new NotFoundException('Такого прохання немає');
      if (status === 'cancelled' ? !isOwner : !hasRole(user.role, 'manager')) {
        throw new ForbiddenException(
          status === 'cancelled' ? 'Відкликати прохання може лише клієнт' : 'Рішення приймає менеджер',
        );
      }
      const { rows: requests } = await tx.execute<PendingRequest>(sql`
        select kind, status, to_char(end_date, 'YYYY-MM-DD') as "endDate", extra_price as "extraPrice"
        from client_requests where id = ${id}`);
      const request = requests[0]!;
      if (request.status === status) return;
      if (request.status !== 'pending') throw new ConflictException('На це прохання вже відповіли');

      if (status === 'accepted') {
        if (request.kind === 'replacement') throw new BadRequestException('Запропонуйте клієнту конкретну річ на заміну');
        await this.extend(tx, booking, request.endDate!, request.extraPrice!);
      }
      await tx.execute(sql`
        update client_requests
        set status = ${status}, answer = ${answer || null}, decided_at = now(), decided_by = ${user.id}
        where id = ${id}`);
      if (status !== 'cancelled') await recordEvent(tx, 'request.decided', { bookingId, kind: request.kind, status, answer });
    });
    return bookingId;
  }

  private checkOwner(user: Profile, booking: LockedBooking) {
    if (booking.customerId !== user.id) throw new NotFoundException('Такої броні немає');
  }

  private canExtend({ status, endDate }: LockedBooking) {
    return (status === 'confirmed' || status === 'issued') && endDate >= kyivDate();
  }

  private async freeDays(tx: DatabaseExecutor, booking: LockedBooking): Promise<ExtensionOptions> {
    const days = rentalDays(booking.startDate, booking.endDate);
    const { rows } = await tx.execute<{ endDate: string }>(sql`
      select to_char(d, 'YYYY-MM-DD') as "endDate"
      from generate_series(
        ${booking.endDate}::date + interval '1 day',
        ${addDays(booking.startDate, MAX_RENTAL_DAYS - 1)}::date::timestamp,
        interval '1 day'
      ) d
      where not exists (
        select 1 from inventory_allocations own join inventory_items i on i.id = own.inventory_item_id
        where own.booking_id = ${booking.id} and own.released_at is null and exists (
          select 1 from inventory_allocations busy join bookings holder on holder.id = busy.booking_id
          where busy.inventory_item_id = i.id and busy.booking_id <> own.booking_id and busy.released_at is null
            and busy.occupied_period && tstzrange(lower(own.occupied_period), upper(${occupiedPeriod(sql`d`, sql`d`)}))
            and not (holder.status = 'hold' and holder.hold_expires_at <= now())
        )
      )
      order by d`);
    if (rows.length === 0) return [];
    const priceFor = await this.tariff(tx, booking.id);
    return rows.map(({ endDate }) => ({
      endDate,
      extraPrice: Math.max(0, priceFor(rentalDays(booking.startDate, endDate)) - priceFor(days)),
    }));
  }

  /** Ціна цього комплекту за вказану кількість діб. */
  private async tariff(tx: DatabaseExecutor, bookingId: number): Promise<(days: number) => number> {
    const { rows } = await tx.execute<{ dailyPrice: number; discounts: Discount[]; surcharges: number[]; extras: number[] }>(sql`
      select c.daily_price as "dailyPrice", ${discountsJson} as "discounts",
        coalesce(json_agg(i.daily_price - base.price) filter (where coalesce(r.is_required, true)), '[]') as "surcharges",
        coalesce(json_agg(i.daily_price) filter (where not r.is_required), '[]') as "extras"
      from bookings b
      join costumes c on c.id = b.costume_id
      join inventory_allocations a on a.booking_id = b.id
      join inventory_items i on i.id = a.inventory_item_id
      -- Комплектацію могли змінити після бронювання, тоді річ рахуємо як обов'язкову.
      left join kit_requirements r on r.costume_id = c.id and r.component_type_id = i.component_type_id
      cross join lateral (
        select min(x.daily_price) as price from inventory_items x where x.component_type_id = i.component_type_id
      ) base
      where b.id = ${bookingId}
      group by c.id`);
    const { dailyPrice, discounts, surcharges, extras } = rows[0]!;
    return (days) =>
      calculatePrice({ days, costumeDailyPrice: dailyPrice, surcharges, extrasDailyPrices: extras, deposit: 0, discounts }).total;
  }

  private async extend(tx: DatabaseExecutor, booking: LockedBooking, endDate: string, extraPrice: number) {
    const own = sql`select inventory_item_id from inventory_allocations where booking_id = ${booking.id}`;
    // Те саме блокування беруть нові броні, тому речі не займуть, поки ми перевіряємо.
    await tx.execute(sql`select 1 from inventory_items where id in (${own}) order by id for update`);
    await new PostgresInventory(tx).releaseExpiredHolds(sql`a.inventory_item_id in (${own})`);
    if (!this.canExtend(booking) || !(await this.freeDays(tx, booking)).some((day) => day.endDate === endDate)) {
      throw new ConflictException('Речі вже заброньовані на ці дні. Відхиліть прохання або домовтеся про іншу дату.');
    }
    await tx.execute(sql`
      update inventory_allocations a
      set occupied_period = tstzrange(lower(a.occupied_period), upper(${occupiedPeriod(endDate, endDate)}))
      where a.booking_id = ${booking.id} and a.released_at is null`);
    await tx.execute(sql`
      update bookings set end_date = ${endDate}, total_price = total_price + ${extraPrice} where id = ${booking.id}`);
  }
}
