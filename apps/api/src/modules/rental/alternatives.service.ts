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
  costumeId: number;
  size: Size | null;
  from: string;
  to: string;
  price: number;
  themes: string[];
};

/** Інші костюми, повний комплект яких вільний на дати броні й у розмірі клієнта. */
@Injectable()
export class AlternativesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {}

  async list(bookingId: number): Promise<CostumeCard[]> {
    return (await this.find(await this.booking(bookingId))).slice(0, LIMIT);
  }

  async offer(manager: Profile, bookingId: number, costumeId: number): Promise<void> {
    const booking = await this.booking(bookingId);
    const costume = (await this.find(booking)).find(({ id }) => id === costumeId);
    if (!costume) throw new ConflictException('Цей костюм уже зайняли на дати броні');
    const link = new URLSearchParams({ from: booking.from, to: booking.to });
    if (booking.size) link.set('size', booking.size);
    await this.db.transaction(async (tx) => {
      await recordEvent(tx, 'alternative.offered', { bookingId, costume: costume.title, link: `/costumes/${costumeId}?${link}` });
      await audit(tx, manager, `Бронь №${bookingId}: запропоновано «${costume.title}»`, `/manager/bookings/${bookingId}`);
    });
  }

  private async booking(id: number): Promise<BookingRow> {
    const { rows } = await this.db.execute<BookingRow>(sql`
      select b.status as "status", b.costume_id::int as "costumeId", b.size as "size", c.daily_price as "price",
        to_char(b.start_date, 'YYYY-MM-DD') as "from", to_char(b.end_date, 'YYYY-MM-DD') as "to",
        (
          select coalesce(json_agg(t.slug), '[]') from costume_themes ct join themes t on t.id = ct.theme_id
          where ct.costume_id = c.id
        ) as "themes"
      from bookings b join costumes c on c.id = b.costume_id where b.id = ${id}`);
    const booking = rows[0];
    if (!booking) throw new NotFoundException('Такої броні немає');
    if (!['pending', 'confirmed', 'rejected', 'cancelled'].includes(booking.status) || booking.to < kyivDate()) {
      throw new ConflictException('Інший костюм можна запропонувати лише до видачі');
    }
    return booking;
  }

  /** Спершу костюми зі спільною тематикою, серед них ближчі за ціною. */
  private async find({ costumeId, size, from, to, price, themes }: BookingRow): Promise<CostumeCard[]> {
    const { items } = await this.catalog.search({ from, to, size: size ?? undefined, sort: 'relevance', page: 1, pageSize: 200 });
    const shared = (costume: CostumeCard) => costume.themes.filter(({ slug }) => themes.includes(slug)).length;
    const gap = (costume: CostumeCard) => Math.abs(costume.dailyPrice - price);
    return items
      .filter(({ id, sizes }) => id !== costumeId && sizes.length > 0)
      .sort((a, b) => shared(b) - shared(a) || gap(a) - gap(b));
  }
}
