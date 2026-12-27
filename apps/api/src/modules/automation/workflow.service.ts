import { Inject, Injectable, Logger } from '@nestjs/common';
import type { RentalRules } from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { BookingService } from '../booking/application/booking.service.js';
import { PostgresBookingTransaction, runTransaction } from '../booking/infrastructure/postgres-booking.store.js';
import { replaceAutomatically } from '../compatibility/replacements.js';
import { itemIsOverdue } from '../inventory/infrastructure/availability.sql.js';
import { loadRules } from '../rules/rules.store.js';
import { TailoringService } from '../tailoring/tailoring.service.js';
import { AutomationService } from './automation.service.js';
import { raiseException, resolveExceptions } from './exceptions.js';

const today = sql`(now() at time zone 'Europe/Kyiv')::date`;
/** Прокат ще не дошив костюм, тож клієнт не міг його забрати. */
const isBeingSewn = sql`exists (
  select 1 from tailoring_orders t where t.booking_id = b.id and t.status in ('accepted', 'sewing', 'fitting')
)`;
const itemIsUsable = sql`i.condition = 'available' and not ${itemIsOverdue}`;

/**
 * Веде броні далі без участі людини. Кожен крок працює з однією бронню в окремій
 * транзакції й заново перевіряє її стан, тому повтор або друга копія сервера безпечні.
 */
@Injectable()
export class WorkflowService {
  private readonly logger = new Logger(WorkflowService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(BookingService) private readonly bookings: BookingService,
    @Inject(AutomationService) private readonly automation: AutomationService,
    @Inject(TailoringService) private readonly tailoring: TailoringService,
  ) {}

  async run(): Promise<void> {
    const rules = await loadRules(this.db);
    await this.bookings.expireHolds();
    await this.closeNoShows(rules);
    for (const id of await this.bookings.findPending()) await this.attempt(id, () => this.bookings.recheckPending(id));
    await this.dropOutdated();
    for (const { bookingId, itemId } of await this.automation.findBrokenItems(rules.replaceWithinDays)) {
      await this.attempt(bookingId, () => this.replaceBroken(bookingId, itemId, rules));
    }
    await this.escalateSilence(rules);
    await this.detectOverdue();
    await this.tailoring.run(rules);
    for (const id of await this.find(sql`b.status = 'confirmed' and b.start_date <= ${today} + 1 and ${isBeingSewn}`)) {
      await this.attempt(id, () => this.raise({ kind: 'sewing', bookingId: id, text: 'Скоро видача, а костюм ще не дошито' }));
    }
  }

  /** Клієнт не прийшов до кінця строку. */
  private async closeNoShows({ closeNoShow }: RentalRules) {
    for (const id of await this.find(sql`b.status in ('pending', 'confirmed') and b.end_date < ${today} and not ${isBeingSewn}`)) {
      await this.attempt(id, () =>
        closeNoShow
          ? this.bookings.closeNoShow(id)
          : this.raise({ kind: 'no_show', bookingId: id, text: 'Костюм не забрали до кінця строку оренди' }),
      );
    }
  }

  private async replaceBroken(bookingId: number, itemId: number, rules: RentalRules) {
    await runTransaction(this.db, async (tx) => {
      const booking = await new PostgresBookingTransaction(tx).lockBooking(bookingId);
      if (booking?.status !== 'confirmed') return;
      const { rows } = await tx.execute<{ name: string; problem: string }>(sql`
        select i.name as "name", case when i.condition <> 'available' then i.condition::text else 'overdue' end as "problem"
        from inventory_allocations a join inventory_items i on i.id = a.inventory_item_id
        where a.booking_id = ${bookingId} and i.id = ${itemId} and a.released_at is null and not (${itemIsUsable})`);
      if (rows[0])
        await replaceAutomatically(tx, { bookingId, item: { id: itemId, name: rows[0].name }, problem: rows[0].problem, rules });
    });
  }

  /** Річ повернулася з ремонту або чищення: заміна й випадок уже не потрібні. */
  private async dropOutdated() {
    await this.db.execute(sql`
      update replacement_requests q set status = 'cancelled', decided_at = now()
      from inventory_items i
      where i.id = q.old_item_id and q.status = 'pending' and q.created_by is null and ${itemIsUsable}`);
    await this.db.execute(sql`
      update exceptions x set resolved_at = now(), resolution = 'Річ знову можна видати'
      from inventory_items i
      where i.id = x.item_id and x.kind = 'replacement' and x.resolved_at is null and ${itemIsUsable}
        and not exists (
          select 1 from client_requests r where r.booking_id = x.booking_id and r.item_id = x.item_id and r.status = 'pending'
        )`);
  }

  /** Клієнт не відповів на пропозицію заміни вчасно. */
  private async escalateSilence({ replacementAnswerHours }: RentalRules) {
    const { rows } = await this.db.execute<{ bookingId: number; itemId: number; name: string }>(sql`
      select q.booking_id::int as "bookingId", q.old_item_id::int as "itemId", i.name as "name"
      from replacement_requests q join bookings b on b.id = q.booking_id join inventory_items i on i.id = q.old_item_id
      where q.status = 'pending' and b.status in ('pending', 'confirmed') and (
        q.created_at < now() - make_interval(hours => ${replacementAnswerHours}) or b.start_date <= ${today}
      )`);
    for (const { bookingId, itemId, name } of rows) {
      const text = `${name}: клієнт не відповів на пропозицію заміни`;
      await this.attempt(bookingId, () => this.raise({ kind: 'replacement', bookingId, itemId, text }));
    }
  }

  private async detectOverdue() {
    for (const id of await this.find(sql`b.status = 'issued' and b.end_date < ${today}`)) {
      await this.attempt(id, () => this.raise({ kind: 'overdue', bookingId: id, text: 'Костюм не повернули вчасно' }));
    }
    // Оренду продовжили вже після запізнення.
    const { rows } = await this.db.execute<{ id: number }>(sql`
      select b.id::int as id from exceptions x join bookings b on b.id = x.booking_id
      where x.kind = 'overdue' and x.resolved_at is null and b.end_date >= ${today}`);
    for (const { id } of rows) await resolveExceptions(this.db, { bookingId: id, kinds: ['overdue'] }, 'Оренду продовжено');
  }

  private raise(exception: Parameters<typeof raiseException>[1]) {
    return this.db.transaction((tx) => raiseException(tx, exception));
  }

  private async find(where: SQL): Promise<number[]> {
    const { rows } = await this.db.execute<{ id: number }>(sql`
      select b.id::int as id from bookings b where ${where} order by b.id limit 200`);
    return rows.map(({ id }) => id);
  }

  /** Збій в одній броні не зупиняє решту, а працівник про нього дізнається. */
  private async attempt(bookingId: number, work: () => Promise<unknown>) {
    try {
      await work();
      await resolveExceptions(this.db, { bookingId, kinds: ['failure'] }, 'Повторна спроба вдалася');
    } catch (error) {
      this.logger.error(`Бронь №${bookingId}: автоматичне опрацювання не вдалося`, error);
      await this.raise({ kind: 'failure', bookingId, text: 'Автоматичне опрацювання не вдалося, система повторить спробу' });
    }
  }
}
