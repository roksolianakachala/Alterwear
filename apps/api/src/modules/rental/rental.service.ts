import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  hasRole,
  kyivDate,
  rentalDays,
  type BookingStatus,
  type IssueRequest,
  type PaymentMethod,
  type Profile,
  type ReplacementDecision,
  type ReplacementOption,
  type ReplacementRequest,
  type ReturnRequest,
} from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { canChangeStatus } from '../booking/domain/booking-status.js';
import { PostgresBookingTransaction, runTransaction } from '../booking/infrastructure/postgres-booking.store.js';
import {
  itemIsOverdue,
  occupiedPeriod,
} from '../inventory/infrastructure/availability.sql.js';
import { audit } from '../admin/audit.js';
import { raiseException, resolveExceptions } from '../automation/exceptions.js';
import { findReplacements, swapItem } from '../compatibility/replacements.js';
import { moneyText } from '../notifications/messages.js';
import { loadRentDue, recordPayment, settleRent } from './payments.js';
import { recordEvent } from '../notifications/outbox.js';

type RentedItem = { id: number; code: string; name: string; isUsable: boolean; isSewing: boolean };
export type LockedBooking = { id: number; customerId: string; status: BookingStatus; startDate: string; endDate: string; deposit: number };

/** Усе, що відбувається з комплектом після бронювання: заміна, видача, повернення. */
@Injectable()
export class RentalService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async issue(manager: Profile, bookingId: number, { codes, method }: IssueRequest): Promise<void> {
    await this.inBooking(bookingId, async (tx, booking) => {
      if (booking.status === 'issued') return;
      if (!canChangeStatus(booking.status, 'issued', manager.role)) {
        throw new ConflictException('Видати можна лише підтверджену бронь');
      }
      const today = kyivDate();
      if (today < booking.startDate) throw new ConflictException('Строк оренди ще не почався');
      if (today > booking.endDate) throw new ConflictException('Строк оренди вже минув');

      const items = await this.lockItems(tx, bookingId);
      if (items.some((item) => item.isSewing)) throw new ConflictException('Костюм ще шиється. Спершу позначте, що він готовий.');
      const unusable = items.filter((item) => !item.isUsable);
      if (unusable.length > 0) {
        const names = unusable.map((item) => item.name).join(', ');
        throw new ConflictException(`Цих речей немає або вони несправні: ${names}. Запропонуйте клієнту заміну.`);
      }
      const foreign = codes.find((code) => !items.some((item) => item.code === code));
      if (foreign) throw new BadRequestException(`Річ ${foreign} не з цієї броні`);
      const unchecked = items.filter((item) => !codes.includes(item.code));
      if (unchecked.length > 0) {
        throw new BadRequestException(`Ще не перевірено: ${unchecked.map((item) => item.name).join(', ')}`);
      }

      await new PostgresBookingTransaction(tx).changeStatus(bookingId, 'issued', { changedBy: manager.id });
      await settleRent(tx, manager, bookingId, method);
      await recordPayment(tx, manager, { bookingId, kind: 'deposit', method, amount: booking.deposit });
    });
  }

  async acceptReturn(manager: Profile, bookingId: number, request: ReturnRequest): Promise<void> {
    await this.inBooking(bookingId, async (tx, booking) => {
      if (!canChangeStatus(booking.status, 'returned', manager.role)) {
        throw new ConflictException('Повернути можна лише виданий костюм');
      }
      const items = await this.lockItems(tx, bookingId);
      const reported = new Set(request.items.map((item) => item.itemId));
      if (reported.size !== request.items.length || items.length !== reported.size || !items.every(({ id }) => reported.has(id))) {
        throw new BadRequestException('Зазначте стан кожної речі комплекту');
      }

      if (request.rentDue !== undefined && request.rentDue !== (await loadRentDue(tx, bookingId))) {
        throw new ConflictException('Сума за оренду щойно змінилася. Перевірте її та прийміть костюм ще раз.');
      }

      const today = kyivDate();
      const lateDays = Math.max(0, rentalDays(booking.endDate, today) - 1);
      if (request.lateFee > 0 && lateDays === 0) throw new BadRequestException('Костюм повернули вчасно');
      const withheld = request.items.reduce((sum, item) => sum + item.charge, request.lateFee);
      if (withheld > booking.deposit) throw new BadRequestException('Утримати можна не більше за заставу');

      await tx.execute(sql`
        insert into booking_returns (booking_id, late_days, late_fee, accepted_by)
        values (${bookingId}, ${lateDays}, ${request.lateFee}, ${manager.id})`);
      await tx.execute(sql`
        insert into condition_reports (booking_id, inventory_item_id, state, note, charge)
        values ${sql.join(
          request.items.map((item) => sql`(${bookingId}, ${item.itemId}, ${item.state}, ${item.note}, ${item.charge})`),
          sql`, `,
        )}`);
      // Пошкоджена річ одразу зникає з каталогу й підбору.
      for (const { itemId, state, note, charge } of request.items) {
        if (state === 'ok') continue;
        await tx.execute(sql`
          update inventory_items set condition = ${state === 'damaged' ? 'repair' : 'retired'} where id = ${itemId}`);
        const { code, name } = items.find(({ id }) => id === itemId)!;
        const text = `Бронь №${bookingId}: ${name}, ${code}, ${state === 'damaged' ? 'пошкоджено, у ремонті' : 'втрачено, списано'}`;
        const details = [note, charge > 0 && `Утримано ${moneyText(charge)}`].filter(Boolean).join('. ');
        await audit(tx, manager, details ? `${text}. ${details}` : text, `/manager/bookings/${bookingId}`, { bookingId });
      }
      await this.closeOccupancy(tx, bookingId, today);
      await new PostgresBookingTransaction(tx).changeStatus(bookingId, 'returned', { changedBy: manager.id });
      // Продовження могли оформити вже після видачі: доплату беремо разом із поверненням.
      await settleRent(tx, manager, bookingId, request.method);
      await recordPayment(tx, manager, {
        bookingId,
        kind: 'deposit',
        method: request.method,
        amount: withheld - booking.deposit,
      });
    });
  }

  /** Приймає решту оплати до видачі чи після продовження або повертає гроші за скасовану бронь. */
  async settleRent(manager: Profile, bookingId: number, method: PaymentMethod): Promise<void> {
    await this.inBooking(bookingId, async (tx) => {
      const amount = await settleRent(tx, manager, bookingId, method);
      if (amount === 0) throw new ConflictException('За цю бронь уже розрахувалися');
    });
  }

  /** Клієнт бачить варіанти для своєї броні, працівник для будь-якої. */
  async replacementOptions(user: Profile, bookingId: number, itemId: number): Promise<ReplacementOption[]> {
    if (hasRole(user.role, 'manager')) return findReplacements(this.db, bookingId, itemId);
    const { rows } = await this.db.execute(sql`
      select 1 from bookings where id = ${bookingId} and customer_id = ${user.id}`);
    if (rows.length === 0) throw new NotFoundException('Такої броні немає');
    return (await findReplacements(this.db, bookingId, itemId)).filter(({ conflict }) => conflict === null);
  }

  async proposeReplacement(manager: Profile, bookingId: number, request: ReplacementRequest): Promise<void> {
    await this.inBooking(bookingId, async (tx, booking) => {
      if (booking.status !== 'pending' && booking.status !== 'confirmed') {
        throw new ConflictException('Замінити річ можна лише до видачі');
      }
      const { rows } = await tx.execute(sql`
        select 1 from inventory_allocations a
        join inventory_items old on old.id = a.inventory_item_id
        join inventory_items i on i.component_type_id = old.component_type_id and i.id <> old.id
        where a.booking_id = ${bookingId} and old.id = ${request.oldItemId} and i.id = ${request.newItemId}`);
      if (rows.length === 0) throw new BadRequestException('Замінити можна лише на річ того самого виду');
      const option = (await findReplacements(tx, bookingId, request.oldItemId)).find(({ id }) => id === request.newItemId);
      if (!option) throw new ConflictException('Цю річ уже зайняли на дати броні');

      // Нова пропозиція замість попередньої, на яку клієнт ще не відповів.
      await tx.execute(sql`
        update replacement_requests set status = 'cancelled', decided_at = now()
        where booking_id = ${bookingId} and old_item_id = ${request.oldItemId} and status = 'pending'`);
      await tx.execute(sql`
        insert into replacement_requests (booking_id, old_item_id, new_item_id, reason, price_diff, created_by)
        values (
          ${bookingId}, ${request.oldItemId}, ${request.newItemId}, ${request.reason}, ${Math.min(0, option.priceDiff)}, ${manager.id}
        )`);
      await resolveExceptions(tx, { bookingId, kinds: ['replacement'], itemId: request.oldItemId }, 'Запропоновано заміну', manager);
      await audit(tx, manager, `Бронь №${bookingId}: запропоновано заміну. ${request.reason}`, `/manager/bookings/${bookingId}`, { bookingId });
      // Якщо заміни просив сам клієнт, пропозиція і є відповіддю.
      await tx.execute(sql`
        update client_requests set status = 'accepted', decided_at = now(), decided_by = ${manager.id}
        where booking_id = ${bookingId} and item_id = ${request.oldItemId} and status = 'pending'`);
      await recordEvent(tx, 'replacement.proposed', { bookingId });
    });
  }

  /** Повертає номер броні. */
  async decideReplacement(user: Profile, id: number, { status }: ReplacementDecision): Promise<number> {
    const { rows } = await this.db.execute<{ bookingId: number }>(sql`
      select booking_id::int as "bookingId" from replacement_requests where id = ${id}`);
    if (!rows[0]) throw new NotFoundException('Такої пропозиції немає');
    const { bookingId } = rows[0];

    await this.inBooking(bookingId, async (tx, booking) => {
      const isOwner = booking.customerId === user.id;
      if (!isOwner && !hasRole(user.role, 'manager')) throw new NotFoundException('Такої пропозиції немає');
      if (status === 'cancelled' ? !hasRole(user.role, 'manager') : !isOwner) {
        throw new ConflictException(
          status === 'cancelled' ? 'Відкликати пропозицію може лише менеджер' : 'Рішення про заміну приймає клієнт',
        );
      }
      if (booking.status !== 'hold' && booking.status !== 'pending' && booking.status !== 'confirmed' && status === 'accepted') {
        throw new ConflictException('Ця пропозиція вже не діє');
      }

      const { rows: requests } = await tx.execute<{
        status: string;
        oldItemId: number;
        newItemId: number;
        priceDiff: number;
        oldName: string;
      }>(sql`
        select q.status as "status", q.old_item_id::int as "oldItemId", q.new_item_id::int as "newItemId",
          q.price_diff as "priceDiff", old.name as "oldName"
        from replacement_requests q join inventory_items old on old.id = q.old_item_id where q.id = ${id}`);
      const request = requests[0]!;
      if (request.status === status) return;
      if (request.status !== 'pending') throw new ConflictException('Ця пропозиція вже не діє');

      if (status === 'accepted') await swapItem(tx, { bookingId, ...request });
      await tx.execute(sql`update replacement_requests set status = ${status}, decided_at = now() where id = ${id}`);
      if (status === 'declined' && booking.status !== 'hold') {
        await raiseException(tx, {
          kind: 'replacement',
          bookingId,
          itemId: request.oldItemId,
          text: `${request.oldName}: клієнт відмовився від заміни`,
        });
      }
      await recordEvent(tx, `replacement.${status}`, { bookingId });
    });
    return bookingId;
  }

  /**
   * Повернули раніше: решта днів одразу вільна. Повернули пізніше: період довший,
   * але не заходить на наступну бронь, інакше база не дозволила б його записати.
   */
  private async closeOccupancy(tx: DatabaseExecutor, bookingId: number, today: string) {
    await tx.execute(sql`
      update inventory_allocations a
      set occupied_period = tstzrange(lower(a.occupied_period), least(
        upper(${occupiedPeriod(today, today)}),
        (
          select min(lower(next.occupied_period)) from inventory_allocations next
          where next.inventory_item_id = a.inventory_item_id and next.id <> a.id
            and next.released_at is null and lower(next.occupied_period) > lower(a.occupied_period)
        )
      ))
      where a.booking_id = ${bookingId} and a.released_at is null`);
  }

  private async lockItems(tx: DatabaseExecutor, bookingId: number): Promise<RentedItem[]> {
    const { rows } = await tx.execute<RentedItem>(sql`
      select i.id::int as "id", i.code as "code", i.name as "name", i.condition = 'available' and not ${itemIsOverdue} as "isUsable",
        i.condition = 'sewing' as "isSewing"
      from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
      where a.booking_id = ${bookingId} and a.released_at is null
      order by i.id
      for update of i`);
    return rows;
  }

  inBooking(id: number, work: (tx: DatabaseExecutor, booking: LockedBooking) => Promise<void>): Promise<void> {
    return runTransaction(this.db, async (tx) => {
      const state = await new PostgresBookingTransaction(tx).lockBooking(id);
      if (!state) throw new NotFoundException('Такої броні немає');
      const { rows } = await tx.execute<{ startDate: string; endDate: string; deposit: number }>(sql`
        select to_char(start_date, 'YYYY-MM-DD') as "startDate", to_char(end_date, 'YYYY-MM-DD') as "endDate", deposit
        from bookings where id = ${id}`);
      await work(tx, { ...state, ...rows[0]! });
    });
  }
}

