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
  rentalDays,
  type ClientRequestDecision,
  type ExtensionOptions,
  type NewClientRequest,
  type Profile,
} from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { audit, auditDecision } from '../admin/audit.js';
import { raiseException, resolveExceptions } from '../automation/exceptions.js';
import { loadBookingPricing } from '../booking/infrastructure/booking-price.js';
import { findReplacements, swapItem } from '../compatibility/replacements.js';
import { occupiedPeriod } from '../inventory/infrastructure/availability.sql.js';
import { PostgresInventory } from '../inventory/infrastructure/postgres-inventory.js';
import { dayText } from '../notifications/messages.js';
import { recordEvent } from '../notifications/outbox.js';
import { extensionPolicy } from '../rules/domain/policies.js';
import { evaluate } from '../rules/domain/rule-engine.js';
import { loadRules } from '../rules/rules.store.js';
import { RentalService, type LockedBooking } from './rental.service.js';

type PendingRequest = {
  kind: 'extension' | 'replacement';
  status: string;
  itemId: number | null;
  endDate: string | null;
  extraPrice: number | null;
};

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
      if (rows.length > 0) throw new ConflictException('Попереднє прохання ще розглядає працівник');

      if (request.kind === 'extension') await this.requestExtension(tx, booking, request);
      else await this.requestReplacement(tx, booking, request);
    });
  }

  /** За відсутності конфліктів продовжує одразу, а надто довге продовження передає працівнику. */
  private async requestExtension(
    tx: DatabaseExecutor,
    booking: LockedBooking,
    request: Extract<NewClientRequest, { kind: 'extension' }>,
  ) {
    if (!this.canExtend(booking)) throw new ConflictException('Цю оренду вже не можна продовжити');
    const option = (await this.freeDays(tx, booking)).find(({ endDate }) => endDate === request.endDate);
    if (!option) throw new ConflictException('До цієї дати продовжити не вийде: речі вже заброньовані');

    const extraDays = rentalDays(booking.endDate, option.endDate) - 1;
    const { verdict, checks, reasons } = evaluate(extensionPolicy, { rules: await loadRules(tx), extraDays });
    const isAccepted = verdict === 'accept';
    if (isAccepted) await this.extend(tx, booking, option.endDate, option.extraPrice);
    await tx.execute(sql`
      insert into client_requests (booking_id, kind, end_date, extra_price, comment, status, decided_at)
      values (
        ${booking.id}, 'extension', ${option.endDate}, ${option.extraPrice}, ${request.comment},
        ${isAccepted ? 'accepted' : 'pending'}, ${isAccepted ? sql`now()` : null}
      )`);
    if (isAccepted) {
      const free = { text: 'Усі речі комплекту вільні до нової дати', passed: true };
      await auditDecision(tx, booking.id, `оренду продовжено до ${dayText(option.endDate)}`, [free, ...checks]);
      await recordEvent(tx, 'request.decided', { bookingId: booking.id, kind: 'extension', status: 'accepted' });
    } else {
      const text = `Клієнт просить продовжити до ${dayText(option.endDate)}. ${reasons.join('. ')}`;
      await raiseException(tx, { kind: 'extension', bookingId: booking.id, text, details: checks });
    }
  }

  /** Вибрану сумісну річ міняє одразу. Без вибору прохання розглядає працівник. */
  private async requestReplacement(
    tx: DatabaseExecutor,
    booking: LockedBooking,
    { itemId, newItemId, comment }: Extract<NewClientRequest, { kind: 'replacement' }>,
  ) {
    if (booking.status !== 'pending' && booking.status !== 'confirmed') {
      throw new ConflictException('Замінити річ можна лише до видачі');
    }
    const { rows } = await tx.execute<{ name: string }>(sql`
      select i.name as "name" from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
      where a.booking_id = ${booking.id} and i.id = ${itemId}`);
    if (!rows[0]) throw new BadRequestException('Такої речі у броні немає');
    const { name } = rows[0];

    if (newItemId && (await loadRules(tx)).autoReplace) {
      const option = (await findReplacements(tx, booking.id, itemId)).find(({ id }) => id === newItemId);
      if (!option) throw new ConflictException('Цю річ щойно зайняли. Виберіть іншу.');
      if (option.conflict) throw new ConflictException(option.conflict);
      await swapItem(tx, { bookingId: booking.id, oldItemId: itemId, newItemId, priceDiff: option.priceDiff });
      await tx.execute(sql`
        update replacement_requests set status = 'cancelled', decided_at = now()
        where booking_id = ${booking.id} and old_item_id = ${itemId} and status = 'pending'`);
      await tx.execute(sql`
        insert into replacement_requests (booking_id, old_item_id, new_item_id, reason, price_diff, status, decided_at)
        values (${booking.id}, ${itemId}, ${newItemId}, ${comment || 'На прохання клієнта'}, ${option.priceDiff}, 'accepted', now())`);
      await auditDecision(tx, booking.id, `${name} замінено на прохання клієнта: ${option.color}, ${option.code}`, [
        { text: 'Нова річ справна, вільна на весь строк і сумісна з комплектом', passed: true },
        { text: 'Клієнт погодився з новою ціною', passed: true },
      ]);
      return;
    }

    const text = comment || 'Клієнт просить іншу річ';
    await tx.execute(sql`
      insert into client_requests (booking_id, kind, item_id, comment)
      values (${booking.id}, 'replacement', ${itemId}, ${text})`);
    await raiseException(tx, {
      kind: 'replacement',
      bookingId: booking.id,
      itemId,
      text: `${name}: клієнт просить заміну. ${text}`,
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
        select kind, status, item_id::int as "itemId", to_char(end_date, 'YYYY-MM-DD') as "endDate", extra_price as "extraPrice"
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
      await resolveExceptions(
        tx,
        { bookingId, kinds: [request.kind], itemId: request.itemId ?? undefined },
        status === 'cancelled' ? 'Клієнт відкликав прохання' : 'Працівник відповів на прохання',
        user,
      );
      if (status !== 'cancelled') {
        const text = `${request.kind === 'extension' ? 'продовження' : 'заміну'} ${status === 'accepted' ? 'погоджено' : 'відхилено'}`;
        const link = `/manager/bookings/${bookingId}`;
        await audit(tx, user, `Бронь №${bookingId}: ${text}${answer && `. ${answer}`}`, link, { bookingId });
        await recordEvent(tx, 'request.decided', { bookingId, kind: request.kind, status, answer });
      }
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
    const { maxRentalDays } = await loadRules(tx);
    const { rows } = await tx.execute<{ endDate: string }>(sql`
      select to_char(d, 'YYYY-MM-DD') as "endDate"
      from generate_series(
        ${booking.endDate}::date + interval '1 day',
        ${addDays(booking.startDate, maxRentalDays - 1)}::date::timestamp,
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
    const { totalFor: priceFor } = await loadBookingPricing(tx, booking.id);
    return rows.map(({ endDate }) => ({
      endDate,
      extraPrice: Math.max(0, priceFor(rentalDays(booking.startDate, endDate)) - priceFor(days)),
    }));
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
