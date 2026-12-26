import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { ModeratedReview, Moderation, Profile, Review, ReviewRequest, ReviewStatus } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { audit } from '../admin/audit.js';
import { DB } from '../../db/database.module.js';

const reviewColumns = sql`
  v.id::int as "id", v.rating as "rating", v.text as "text",
  coalesce(nullif(split_part(trim(p.full_name), ' ', 1), ''), 'Клієнт') as "author",
  to_char(v.created_at at time zone 'Europe/Kyiv', 'YYYY-MM-DD') as "date"`;
const from = sql`from reviews v join bookings b on b.id = v.booking_id join profiles p on p.id = b.customer_id`;

@Injectable()
export class ReviewsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async ofCostume(costumeId: number): Promise<Review[]> {
    const { rows } = await this.db.execute<Review>(sql`
      select ${reviewColumns} ${from}
      where b.costume_id = ${costumeId} and v.status = 'published'
      order by v.created_at desc limit 50`);
    return rows;
  }

  /** Змінений відгук знову чекає на перевірку. */
  async save(user: Profile, bookingId: number, { rating, text }: ReviewRequest): Promise<void> {
    const { rows } = await this.db.execute<{ status: string; costumeId: number | null }>(sql`
      select status, costume_id as "costumeId" from bookings where id = ${bookingId} and customer_id = ${user.id}`);
    if (!rows[0]) throw new NotFoundException('Такої броні немає');
    if (rows[0].status !== 'returned') throw new ConflictException('Відгук можна залишити після повернення костюма');
    if (rows[0].costumeId === null) throw new ConflictException('Відгуки збираємо лише про готові костюми');
    await this.db.execute(sql`
      insert into reviews (booking_id, rating, text) values (${bookingId}, ${rating}, ${text})
      on conflict (booking_id) do update
      set rating = excluded.rating, text = excluded.text, status = 'pending', moderated_by = null, created_at = now()`);
  }

  async forModeration(status: ReviewStatus): Promise<ModeratedReview[]> {
    const { rows } = await this.db.execute<ModeratedReview>(sql`
      select ${reviewColumns}, v.status as "status", b.id::int as "bookingId",
        json_build_object('id', c.id, 'title', c.title) as "costume"
      ${from} join costumes c on c.id = b.costume_id
      where v.status = ${status}
      order by v.created_at ${status === 'pending' ? sql`asc` : sql`desc`} limit 100`);
    return rows;
  }

  async moderate(moderator: Profile, id: number, { status }: Moderation): Promise<void> {
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ bookingId: number }>(sql`
        update reviews set status = ${status}, moderated_by = ${moderator.id} where id = ${id}
        returning booking_id::int as "bookingId"`);
      if (!rows[0]) throw new NotFoundException('Такого відгуку немає');
      const { bookingId } = rows[0];
      const text = status === 'published' ? 'Відгук опубліковано' : 'Відгук приховано';
      await audit(tx, moderator, `${text}, бронь №${bookingId}`, `/manager/bookings/${bookingId}`);
    });
  }
}
