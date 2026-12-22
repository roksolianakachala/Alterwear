import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { SIZES, type CatalogPage, type CatalogQuery, type CostumeCard, type CostumeDetails, type Theme } from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { itemFits, itemIsFree, kitIsAvailable, occupiedPeriod } from '../inventory/infrastructure/availability.sql.js';

/** Нижча межа знаходить більше, але й більше зайвого. 0,45 пропускає 1-2 помилки в слові. */
const SIMILARITY_THRESHOLD = '0.45';

const allSizes = sql`(values ${sql.join(
  SIZES.map((size, index) => sql`(${size}::text, ${index}::int)`),
  sql`, `,
)}) as s(size, position)`;

/** Відгуки, які пройшли перевірку, для костюма з псевдонімом c. */
const publishedReviews = sql`
  from reviews v join bookings vb on vb.id = v.booking_id
  where vb.costume_id = c.id and v.status = 'published'`;
const averageRating = sql`(select round(avg(v.rating), 1)::float ${publishedReviews})`;
/** Скільки разів костюм брали за останній рік. */
const popularity = sql`(
  select count(*) from bookings pb
  where pb.costume_id = c.id and pb.status in ('pending', 'confirmed', 'issued', 'returned')
    and pb.start_date > now() - interval '1 year'
)`;

const cardColumns = (period?: SQL): SQL => sql`
  c.id::int as "id",
  c.title as "title",
  c.daily_price as "dailyPrice",
  c.deposit as "deposit",
  (
    select m.url from media_assets m
    where m.costume_id = c.id and m.kind = 'photo'
    order by m.position, m.id limit 1
  ) as "imageUrl",
  (
    select coalesce(json_agg(json_build_object('slug', t.slug, 'name', t.name) order by t.id), '[]')
    from costume_themes ct join themes t on t.id = ct.theme_id
    where ct.costume_id = c.id
  ) as "themes",
  ${averageRating} as "rating",
  (select count(*)::int ${publishedReviews}) as "reviewCount",
  (
    select coalesce(json_agg(s.size order by s.position), '[]')
    from ${allSizes}
    where ${kitIsAvailable(sql`c.id`, itemFits(sql`s.size`), period)}
  ) as "sizes"`;

@Injectable()
export class CatalogService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async search(query: CatalogQuery): Promise<CatalogPage> {
    const period = query.from && query.to ? occupiedPeriod(query.from, query.to) : undefined;
    const where = sql.join(this.filters(query, period), sql` and `);

    return this.db.transaction(async (tx) => {
      // Діє лише в межах цієї транзакції, потрібне оператору <% нижче.
      await tx.execute(sql`select set_config('pg_trgm.word_similarity_threshold', ${SIMILARITY_THRESHOLD}, true)`);
      const count = await tx.execute<{ total: number }>(sql`select count(*)::int as total from costumes c where ${where}`);
      const items = await tx.execute<CostumeCard>(sql`
        select ${cardColumns(period)}
        from costumes c
        where ${where}
        order by ${this.order(query)}
        limit ${query.pageSize} offset ${(query.page - 1) * query.pageSize}`);
      return { items: items.rows, total: count.rows[0]!.total, page: query.page, pageSize: query.pageSize };
    });
  }

  async findOne(id: number): Promise<CostumeDetails> {
    const { rows } = await this.db.execute<CostumeDetails>(sql`
      select ${cardColumns()},
        c.description as "description",
        c.rental_terms as "rentalTerms",
        (
          select coalesce(json_agg(json_build_object('url', m.url, 'alt', m.alt) order by m.position, m.id), '[]')
          from media_assets m where m.costume_id = c.id and m.kind = 'photo'
        ) as "images",
        (select m.url from media_assets m where m.costume_id = c.id and m.kind = 'model' limit 1) as "modelUrl",
        (
          select coalesce(json_agg(json_build_object(
            'id', ct.id,
            'name', ct.name,
            'required', r.is_required,
            'dailyPrice', (
              select coalesce(min(i.daily_price), 0) from inventory_items i
              where i.component_type_id = ct.id and i.condition = 'available'
            ),
            'sizes', (
              select coalesce(json_agg(distinct i.size), '[]') from inventory_items i
              where i.component_type_id = ct.id and i.condition = 'available'
            ),
            'colors', (
              select coalesce(json_agg(distinct i.color), '[]') from inventory_items i
              where i.component_type_id = ct.id and i.condition = 'available'
            )
          ) order by r.is_required desc, ct.id), '[]')
          from kit_requirements r join component_types ct on ct.id = r.component_type_id
          where r.costume_id = c.id
        ) as "components"
      from costumes c
      where c.id = ${id} and c.is_published`);
    if (!rows[0]) throw new NotFoundException('Такого костюма немає');
    return rows[0];
  }

  async favorites(profileId: string): Promise<CostumeCard[]> {
    const { rows } = await this.db.execute<CostumeCard>(sql`
      select ${cardColumns()}
      from favorites f join costumes c on c.id = f.costume_id
      where f.profile_id = ${profileId} and c.is_published
      order by f.created_at desc, c.id`);
    return rows;
  }

  async addFavorite(profileId: string, costumeId: number): Promise<void> {
    const { rowCount } = await this.db.execute(sql`
      insert into favorites (profile_id, costume_id)
      select ${profileId}, c.id from costumes c where c.id = ${costumeId} and c.is_published
      on conflict (profile_id, costume_id) do update set created_at = favorites.created_at`);
    if (!rowCount) throw new NotFoundException('Такого костюма немає');
  }

  async removeFavorite(profileId: string, costumeId: number): Promise<void> {
    await this.db.execute(sql`delete from favorites where profile_id = ${profileId} and costume_id = ${costumeId}`);
  }

  async colors(): Promise<string[]> {
    const { rows } = await this.db.execute<{ color: string }>(sql`
      select i.color as "color"
      from kit_requirements r
      join costumes c on c.id = r.costume_id and c.is_published
      join inventory_items i on i.component_type_id = r.component_type_id and i.condition = 'available'
      where r.is_required
      group by i.color order by count(distinct c.id) desc, i.color`);
    return rows.map(({ color }) => color);
  }

  async themes(): Promise<Theme[]> {
    const { rows } = await this.db.execute<Theme>(sql`
      select t.slug, t.name, t.description, count(c.id)::int as "costumeCount"
      from themes t
      left join costume_themes ct on ct.theme_id = t.id
      left join costumes c on c.id = ct.costume_id and c.is_published
      group by t.id
      order by t.id`);
    return rows;
  }

  private filters(query: CatalogQuery, period?: SQL): SQL[] {
    const filters = [sql`c.is_published`];
    if (query.q) {
      // <% порівнює слова за трійками літер, тому знаходить і «сукння».
      filters.push(sql`(${query.q} <% c.title or strpos(lower(c.title), lower(${query.q})) > 0)`);
    }
    if (query.theme) {
      filters.push(sql`exists (
        select 1 from costume_themes ct join themes t on t.id = ct.theme_id
        where ct.costume_id = c.id and t.slug = ${query.theme})`);
    }
    if (query.color) {
      // Кольорова річ має ще й підійти за розміром і бути вільною на вибрані дати.
      filters.push(sql`exists (
        select 1 from kit_requirements r join inventory_items i on i.component_type_id = r.component_type_id
        where r.costume_id = c.id and r.is_required and i.color = ${query.color}
          and ${query.size ? itemFits(query.size) : sql`i.condition = 'available'`}
          ${period ? sql`and ${itemIsFree(period)}` : sql``})`);
    }
    if (query.minPrice !== undefined) filters.push(sql`c.daily_price >= ${query.minPrice}`);
    if (query.maxPrice !== undefined) filters.push(sql`c.daily_price <= ${query.maxPrice}`);
    if (query.size) {
      filters.push(kitIsAvailable(sql`c.id`, itemFits(query.size), period));
    } else if (period) {
      filters.push(sql`exists (select 1 from ${allSizes} where ${kitIsAvailable(sql`c.id`, itemFits(sql`s.size`), period)})`);
    }
    return filters;
  }

  /** c.id наприкінці робить порядок сталим, інакше сторінки могли б повторювати костюми. */
  private order(query: CatalogQuery): SQL {
    switch (query.sort) {
      case 'price-asc':
        return sql`c.daily_price, c.id`;
      case 'price-desc':
        return sql`c.daily_price desc, c.id`;
      case 'popular':
        return sql`${popularity} desc, c.id`;
      case 'rating':
        return sql`${averageRating} desc nulls last, c.id`;
      case 'newest':
        return sql`c.created_at desc, c.id desc`;
      case 'relevance':
        return query.q ? sql`word_similarity(${query.q}, c.title) desc, c.id` : sql`c.id`;
    }
  }
}
