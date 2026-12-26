import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { kyivDate, type BookingStatus, type CostumeCard, type Profile, type Size } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { audit } from '../admin/audit.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { recordEvent } from '../notifications/outbox.js';

const LIMIT = 6;

type BookingRow = {
  status: BookingStatus;
  costumeId: number | null;
  size: Size | null;
  from: string;
  to: string;
};

/** Інші костюми, повний комплект яких вільний на дати броні й у розмірі клієнта. */
@Injectable()
export class AlternativesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {}

  async list(bookingId: number): Promise<CostumeCard[]> {
    const booking = await this.booking(bookingId);
    return (await this.costumesLike(booking)).slice(0, LIMIT);
  }

  async offer(manager: Profile, bookingId: number, costumeId: number): Promise<void> {
    const booking = await this.booking(bookingId);
    const costume = (await this.costumesLike(booking)).find(({ id }) => id === costumeId);
    if (!costume) throw new ConflictException('Цей костюм уже зайняли на дати броні');
    const link = new URLSearchParams({ from: booking.from, to: booking.to });
    if (booking.size) link.set('size', booking.size);
    await this.db.transaction(async (tx) => {
      await recordEvent(tx, 'alternative.offered', { bookingId, costume: costume.title, link: `/costumes/${costumeId}?${link}` });
      await audit(tx, manager, `Бронь №${bookingId}: запропоновано «${costume.title}»`, `/manager/bookings/${bookingId}`, { bookingId });
    });
  }

  /** Власний образ не схожий на жоден готовий костюм, тому для нього замін не пропонуємо. */
  private async costumesLike({ costumeId, ...wish }: BookingRow): Promise<CostumeCard[]> {
    return costumeId === null ? [] : this.catalog.alternatives({ costumeId, ...wish });
  }

  private async booking(id: number): Promise<BookingRow> {
    const { rows } = await this.db.execute<BookingRow>(sql`
      select b.status as "status", b.costume_id::int as "costumeId", b.size as "size",
        to_char(b.start_date, 'YYYY-MM-DD') as "from", to_char(b.end_date, 'YYYY-MM-DD') as "to"
      from bookings b where b.id = ${id}`);
    const booking = rows[0];
    if (!booking) throw new NotFoundException('Такої броні немає');
    if (!['pending', 'confirmed', 'rejected', 'cancelled'].includes(booking.status) || booking.to < kyivDate()) {
      throw new ConflictException('Інший костюм можна запропонувати лише до видачі');
    }
    return booking;
  }
}
