import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { audienceOf, closestColors, rentalDays, SIZES, type Audience, type CatalogPage, type CatalogQuery, type CostumeCard, type CostumeDetails, type Size, type Theme } from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { loadRules } from '../rules/rules.store.js';
import { itemFits, itemIsFree, kitIsAvailable, occupiedPeriod } from '../inventory/infrastructure/availability.sql.js';

/** Нижча межа знаходить більше, але й більше зайвого. 0,45 пропускає 1-2 помилки в слові. */
const SIMILARITY_THRESHOLD = '0.45';

const allSizes = sql`(values ${sql.join(
  SIZES.map((size, index) => sql`(${size}::text, ${index}::int, ${audienceOf(size)}::text)`),
  sql`, `,
)}) as s(size, position, audience)`;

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
  c.audience as "audience",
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
    where s.audience = c.audience::text and ${kitIsAvailable(sql`c.id`, itemFits(sql`s.size`), period)}
  ) as "sizes",
  (
    select coalesce(json_agg(distinct i.color), '[]')
    from kit_requirements r join inventory_items i on i.component_type_id = r.component_type_id
    where r.costume_id = c.id and r.is_required and i.condition = 'available'
  ) as "colors"`;

const colorList = (names: string[]) => sql`array[${sql.join(names.map((name) => sql`${name}`), sql`, `)}]::text[]`;

@Injectable()
export class CatalogService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async search(query: CatalogQuery): Promise<CatalogPage> {
    if (query.from && query.to) {
      const { maxRentalDays } = await loadRules(this.db);
      if (rentalDays(query.from, query.to) > maxRentalDays) {
        throw new BadRequestException(`Оренда триває не довше ${maxRentalDays} днів`);
      }
    }
    const period = query.from && query.to ? occupiedPeriod(query.from, query.to) : undefined;
    const colors = query.shade ? closestColors(query.shade, await this.colors()).names : [];
    const where = sql.join(this.filters(query, period, colors), sql` and `);

    return this.db.transaction(async (tx) => {
      // Діє лише в межах цієї транзакції, потрібне оператору <% нижче.
      await tx.execute(sql`select set_config('pg_trgm.word_similarity_threshold', ${SIMILARITY_THRESHOLD}, true)`);
      const count = await tx.execute<{ total: number }>(sql`select count(*)::int as total from costumes c where ${where}`);
      const items = await tx.execute<CostumeCard>(sql`
        select ${cardColumns(period)}
        from costumes c
        where ${where}
        order by ${this.order(query, colors)}
        limit ${query.pageSize} offset ${(query.page - 1) * query.pageSize}`);
      return { items: items.rows, total: count.rows[0]!.total, page: query.page, pageSize: query.pageSize };
    });
  }

  /** Інші костюми, вільні на ці дати. Спершу зі спільною тематикою, серед них ближчі за ціною. */
  async alternatives(wish: { costumeId: number; size: Size | null; from: string; to: string }): Promise<CostumeCard[]> {
    const { rows } = await this.db.execute<{ price: number; audience: Audience; themes: string[] }>(sql`
      select c.daily_price as "price", c.audience as "audience", (
        select coalesce(json_agg(t.slug), '[]') from costume_themes ct join themes t on t.id = ct.theme_id
        where ct.costume_id = c.id
      ) as "themes"
      from costumes c where c.id = ${wish.costumeId}`);
    if (!rows[0]) throw new NotFoundException('Такого костюма немає');
    const { price, audience, themes } = rows[0];
    const { from, to, size } = wish;
    const { items } = await this.search({ audience, from, to, size: size ?? undefined, sort: 'relevance', page: 1, pageSize: 200 });
    const shared = (costume: CostumeCard) => costume.themes.filter(({ slug }) => themes.includes(slug)).length;
    const gap = (costume: CostumeCard) => Math.abs(costume.dailyPrice - price);
    return items
      .filter(({ id, sizes }) => id !== wish.costumeId && sizes.length > 0)
      .sort((a, b) => shared(b) - shared(a) || gap(a) - gap(b));
  }

  async findOne(id: number): Promise<CostumeDetails> {
    const { rows } = await this.db.execute<CostumeDetails>(sql`
      select ${cardColumns()},
        c.description as "description",
        c.rental_terms as "rentalTerms",
        (
          select p.id::int from costumes p
          where p.is_published and p.audience <> c.audience and (p.adult_id = c.id or c.adult_id = p.id) limit 1
        ) as "pairId",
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
      left join costumes c on c.id = ct.costume_id and c.is_published and c.audience = 'adult'
      group by t.id
      order by t.id`);
    return rows;
  }

  private filters(query: CatalogQuery, period: SQL | undefined, colors: string[]): SQL[] {
    const filters = [
      sql`c.is_published`,
      query.audience
        ? sql`c.audience = ${query.audience}`
        : // Дитячу версію ховаємо за дорослою. Костюм, пошитий лише для дитини, показуємо сам.
          sql`not exists (select 1 from costumes a where a.id = c.adult_id and a.is_published)`,
    ];
    if (query.q) {
      // <% порівнює слова за трійками літер, тому знаходить і «сукння».
      filters.push(sql`(${query.q} <% c.title or strpos(lower(c.title), lower(${query.q})) > 0)`);
    }
    if (query.theme) {
      filters.push(sql`exists (
        select 1 from costume_themes ct join themes t on t.id = ct.theme_id
        where ct.costume_id = c.id and t.slug = ${query.theme})`);
    }
    if (colors.length > 0) {
      // Кольорова річ має ще й підійти за розміром і бути вільною на вибрані дати.
      filters.push(sql`exists (
        select 1 from kit_requirements r join inventory_items i on i.component_type_id = r.component_type_id
        where r.costume_id = c.id and r.is_required and i.color = any(${colorList(colors)})
          and ${query.size ? itemFits(query.size) : sql`i.condition = 'available'`}
          ${period ? sql`and ${itemIsFree(period)}` : sql``})`);
    }
    if (query.minPrice !== undefined) filters.push(sql`c.daily_price >= ${query.minPrice}`);
    if (query.maxPrice !== undefined) filters.push(sql`c.daily_price <= ${query.maxPrice}`);
    if (query.size) {
      filters.push(kitIsAvailable(sql`c.id`, itemFits(query.size), period));
    } else if (period) {
      filters.push(sql`exists (select 1 from ${allSizes} where s.audience = c.audience::text and ${kitIsAvailable(sql`c.id`, itemFits(sql`s.size`), period)})`);
    }
    return filters;
  }

  /** c.id наприкінці робить порядок сталим, інакше сторінки могли б повторювати костюми. */
  private order(query: CatalogQuery, colors: string[]): SQL {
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
        if (query.q) return sql`word_similarity(${query.q}, c.title) desc, c.id`;
        // Спершу костюми, колір яких найближчий до вибраного відтінку.
        if (colors.length > 0) {
          return sql`(
            select min(array_position(${colorList(colors)}, i.color::text))
            from kit_requirements r join inventory_items i on i.component_type_id = r.component_type_id
            where r.costume_id = c.id and r.is_required and i.condition = 'available'
          ), c.id`;
        }
        return sql`c.id`;
    }
  }
}
