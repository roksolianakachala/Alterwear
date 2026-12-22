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
import { sql, type SQL } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { canChangeStatus } from '../booking/domain/booking-status.js';
import { PostgresBookingTransaction } from '../booking/infrastructure/postgres-booking.store.js';
import {
  itemIsFree,
  itemIsOverdue,
  occupiedPeriod,
} from '../inventory/infrastructure/availability.sql.js';
import { recordPayment, settleRent } from './payments.js';
import { recordEvent } from '../notifications/outbox.js';
import { PostgresInventory } from '../inventory/infrastructure/postgres-inventory.js';

type RentedItem = { id: number; code: string; name: string; isUsable: boolean };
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

      await new PostgresBookingTransaction(tx).changeStatus(bookingId, 'issued', manager.id);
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
      for (const { itemId, state } of request.items) {
        if (state !== 'ok') {
          await tx.execute(sql`
            update inventory_items set condition = ${state === 'damaged' ? 'repair' : 'retired'} where id = ${itemId}`);
        }
      }
      await this.closeOccupancy(tx, bookingId, today);
      await new PostgresBookingTransaction(tx).changeStatus(bookingId, 'returned', manager.id);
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

  /** Вільні речі того самого виду. Спершу той самий розмір, сумісні кольори та схожий вигляд. */
  async replacementOptions(bookingId: number, itemId: number): Promise<ReplacementOption[]> {
    const { rows } = await this.db.execute<ReplacementOption>(sql`
      select i.id::int as "id", i.code as "code", i.name as "name", i.color as "color", i.size as "size",
        i.size = old.size as "isSameSize",
        rule.reason as "conflict"
      from inventory_allocations a
      join bookings b on b.id = a.booking_id
      join inventory_items old on old.id = a.inventory_item_id
      join inventory_items i on i.component_type_id = old.component_type_id and i.id <> old.id
      left join lateral (
        select r.reason
        from inventory_allocations other
        join inventory_items o on o.id = other.inventory_item_id
        join compatibility_rules r
          on (r.first_type_id, r.first_color, r.second_type_id, r.second_color)
               = (i.component_type_id, i.color, o.component_type_id, o.color)
          or (r.second_type_id, r.second_color, r.first_type_id, r.first_color)
               = (i.component_type_id, i.color, o.component_type_id, o.color)
        where other.booking_id = b.id and o.id <> old.id
        limit 1
      ) rule on true
      where b.id = ${bookingId} and old.id = ${itemId}
        and i.condition = 'available' and ${itemIsFree(sql`a.occupied_period`)}
      order by i.size = old.size desc, rule.reason is null desc, i.color = old.color desc, i.id
      limit 20`);
    return rows;
  }

  async proposeReplacement(manager: Profile, bookingId: number, request: ReplacementRequest): Promise<void> {
    await this.inBooking(bookingId, async (tx, booking) => {
      if (booking.status !== 'pending' && booking.status !== 'confirmed') {
        throw new ConflictException('Замінити річ можна лише до видачі');
      }
      const { rows } = await tx.execute<{ isFree: boolean }>(sql`
        select i.condition = 'available' and ${itemIsFree(sql`a.occupied_period`)} as "isFree"
        from inventory_allocations a
        join inventory_items old on old.id = a.inventory_item_id
        join inventory_items i on i.component_type_id = old.component_type_id and i.id <> old.id
        where a.booking_id = ${bookingId} and old.id = ${request.oldItemId} and i.id = ${request.newItemId}`);
      if (!rows[0]) throw new BadRequestException('Замінити можна лише на річ того самого виду');
      if (!rows[0].isFree) throw new ConflictException('Цю річ уже зайняли на дати броні');

      // Нова пропозиція замість попередньої, на яку клієнт ще не відповів.
      await tx.execute(sql`
        update replacement_requests set status = 'cancelled', decided_at = now()
        where booking_id = ${bookingId} and old_item_id = ${request.oldItemId} and status = 'pending'`);
      await tx.execute(sql`
        insert into replacement_requests (booking_id, old_item_id, new_item_id, reason, created_by)
        values (${bookingId}, ${request.oldItemId}, ${request.newItemId}, ${request.reason}, ${manager.id})`);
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

      const { rows: requests } = await tx.execute<{ status: string; oldItemId: number; newItemId: number }>(sql`
        select status, old_item_id::int as "oldItemId", new_item_id::int as "newItemId"
        from replacement_requests where id = ${id}`);
      const request = requests[0]!;
      if (request.status === status) return;
      if (request.status !== 'pending') throw new ConflictException('Ця пропозиція вже не діє');

      if (status === 'accepted') await this.swapItem(tx, bookingId, request.oldItemId, request.newItemId);
      await tx.execute(sql`update replacement_requests set status = ${status}, decided_at = now() where id = ${id}`);
      await recordEvent(tx, `replacement.${status}`, { bookingId });
    });
    return bookingId;
  }

  /** Міняє річ одним записом: стара звільняється, нова займається, а обмеження в базі ще раз перевіряє дати. */
  private async swapItem(tx: DatabaseExecutor, bookingId: number, oldItemId: number, newItemId: number) {
    // Той самий рядок блокує й бронювання, тому річ не займуть, поки ми перевіряємо.
    await tx.execute(sql`select 1 from inventory_items where id = ${newItemId} for update`);
    await new PostgresInventory(tx).releaseExpiredHolds(sql`a.inventory_item_id = ${newItemId}`);
    const { rowCount } = await tx.execute(sql`
      update inventory_allocations a set inventory_item_id = ${newItemId}
      from inventory_items i
      where a.booking_id = ${bookingId} and a.inventory_item_id = ${oldItemId}
        and i.id = ${newItemId} and i.condition = 'available' and ${this.isFreeFor(bookingId)}`);
    if (!rowCount) throw new ConflictException('Цю річ щойно зайняли. Менеджер запропонує іншу.');
    await tx.execute(sql`
      update bookings b set size = (
        select case when count(distinct i.size) = 1 then min(i.size) end
        from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
        where a.booking_id = b.id and i.size <> 'ONE'
      )
      where b.id = ${bookingId}`);
  }

  private isFreeFor(bookingId: number): SQL {
    return itemIsFree(sql`(
      select own.occupied_period from inventory_allocations own where own.booking_id = ${bookingId} limit 1
    )`);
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
      select i.id::int as "id", i.code as "code", i.name as "name", i.condition = 'available' and not ${itemIsOverdue} as "isUsable"
      from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
      where a.booking_id = ${bookingId} and a.released_at is null
      order by i.id
      for update of i`);
    return rows;
  }

  inBooking(id: number, work: (tx: DatabaseExecutor, booking: LockedBooking) => Promise<void>): Promise<void> {
    return this.db.transaction(async (tx) => {
      const state = await new PostgresBookingTransaction(tx).lockBooking(id);
      if (!state) throw new NotFoundException('Такої броні немає');
      const { rows } = await tx.execute<{ startDate: string; endDate: string; deposit: number }>(sql`
        select to_char(start_date, 'YYYY-MM-DD') as "startDate", to_char(end_date, 'YYYY-MM-DD') as "endDate", deposit
        from bookings where id = ${id}`);
      await work(tx, { ...state, ...rows[0]! });
    });
  }
}

