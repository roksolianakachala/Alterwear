import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  SIZES,
  type AdminCostume,
  type AdminCostumeRow,
  type AdminUser,
  type ComponentInput,
  type CostumeInput,
  type Discount,
  type ItemInput,
  type LogPage,
  type NewItem,
  type Profile,
  type References,
  type Role,
  type RuleInput,
  type ThemeInput,
  type UsersPage,
  type UsersQuery,
} from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { Database, DatabaseExecutor } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { itemFits, kitIsAvailable } from '../inventory/infrastructure/availability.sql.js';
import { audit } from './audit.js';
import { slugOf } from './slug.js';

const PAGE_SIZE = 30;
const hryvnias = (kopecks: number) => `${(kopecks / 100).toLocaleString('uk-UA')} грн`;
const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

/** Перетворює обмеження бази на зрозуміле пояснення. */
async function explain<T>(work: Promise<T>, messages: Record<string, string>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    const source = error instanceof Error && error.cause ? error.cause : error;
    const message = messages[(source as { code?: string }).code ?? ''];
    throw message ? new ConflictException(message) : error;
  }
}

/** Усе, що змінює адміністратор. Кожна зміна потрапляє в журнал разом із самою дією. */
@Injectable()
export class AdminService {
  constructor(@Inject(DB) private readonly db: Database) {}

  // Костюми

  async costumes(): Promise<AdminCostumeRow[]> {
    const { rows } = await this.db.execute<AdminCostumeRow>(sql`
      select c.id::int as "id", c.title as "title", c.daily_price as "dailyPrice", c.deposit as "deposit",
        c.is_published as "isPublished",
        (
          select m.url from media_assets m where m.costume_id = c.id and m.kind = 'photo' order by m.position, m.id limit 1
        ) as "imageUrl",
        (
          select coalesce(json_agg(s.size order by s.position), '[]')
          from (values ${sql.join(
            SIZES.map((size, index) => sql`(${size}::text, ${index}::int)`),
            sql`, `,
          )}) as s(size, position)
          where ${kitIsAvailable(sql`c.id`, itemFits(sql`s.size`))}
        ) as "sizes"
      from costumes c order by c.title`);
    return rows;
  }

  async costume(id: number): Promise<AdminCostume> {
    const { rows } = await this.db.execute<AdminCostume>(sql`
      select c.id::int as "id", c.title as "title", c.description as "description", c.rental_terms as "rentalTerms",
        c.daily_price as "dailyPrice", c.deposit as "deposit", c.is_published as "isPublished",
        (select coalesce(json_agg(ct.theme_id order by ct.theme_id), '[]') from costume_themes ct where ct.costume_id = c.id) as "themeIds",
        (
          select coalesce(json_agg(json_build_object('componentTypeId', r.component_type_id, 'isRequired', r.is_required)
            order by r.is_required desc, r.component_type_id), '[]')
          from kit_requirements r where r.costume_id = c.id
        ) as "components",
        (
          select coalesce(json_agg(m.url order by m.position, m.id), '[]')
          from media_assets m where m.costume_id = c.id and m.kind = 'photo'
        ) as "images",
        (select m.url from media_assets m where m.costume_id = c.id and m.kind = 'model' limit 1) as "modelUrl"
      from costumes c where c.id = ${id}`);
    if (!rows[0]) throw new NotFoundException('Такого костюма немає');
    return rows[0];
  }

  createCostume(admin: Profile, input: CostumeInput): Promise<number> {
    const { title, description, rentalTerms, dailyPrice, deposit, isPublished } = input;
    return this.savingCostume(async (tx) => {
      const { rows } = await tx.execute<{ id: number }>(sql`
        insert into costumes (title, description, rental_terms, daily_price, deposit, is_published)
        values (${title}, ${description}, ${rentalTerms}, ${dailyPrice}, ${deposit}, ${isPublished})
        returning id::int as id`);
      const id = rows[0]!.id;
      await this.saveParts(tx, id, input);
      await audit(tx, admin, `Додано костюм «${title}», ${hryvnias(dailyPrice)} за добу`, `/manager/costumes/${id}`);
      return id;
    });
  }

  async updateCostume(admin: Profile, id: number, input: CostumeInput): Promise<void> {
    const { title, description, rentalTerms, dailyPrice, deposit, isPublished } = input;
    await this.savingCostume(async (tx) => {
      const { rows } = await tx.execute<{ dailyPrice: number; deposit: number; isPublished: boolean }>(sql`
        select daily_price as "dailyPrice", deposit, is_published as "isPublished" from costumes where id = ${id} for update`);
      const old = rows[0];
      if (!old) throw new NotFoundException('Такого костюма немає');
      await tx.execute(sql`
        update costumes set title = ${title}, description = ${description}, rental_terms = ${rentalTerms},
          daily_price = ${dailyPrice}, deposit = ${deposit}, is_published = ${isPublished}
        where id = ${id}`);
      await this.saveParts(tx, id, input);
      const changes = [
        old.dailyPrice !== dailyPrice && `ціна ${hryvnias(old.dailyPrice)} → ${hryvnias(dailyPrice)}`,
        old.deposit !== deposit && `застава ${hryvnias(old.deposit)} → ${hryvnias(deposit)}`,
        old.isPublished !== isPublished && (isPublished ? 'показано в каталозі' : 'сховано з каталогу'),
      ].filter(Boolean);
      await audit(tx, admin, [`Змінено костюм «${title}»`, ...changes].join(', '), `/manager/costumes/${id}`);
    });
  }

  private savingCostume<T>(work: (tx: DatabaseExecutor) => Promise<T>): Promise<T> {
    return explain(this.db.transaction(work), {
      [UNIQUE_VIOLATION]: 'Костюм із такою назвою вже є',
      [FOREIGN_KEY_VIOLATION]: 'Тематику або вид речі щойно видалили. Оновіть сторінку.',
    });
  }

  private async saveParts(tx: DatabaseExecutor, id: number, { title, themeIds, components, images, modelUrl }: CostumeInput) {
    for (const table of [sql`costume_themes`, sql`kit_requirements`]) {
      await tx.execute(sql`delete from ${table} where costume_id = ${id}`);
    }
    await tx.execute(sql`delete from media_assets where costume_id = ${id} and kind in ('photo', 'model')`);
    for (const themeId of new Set(themeIds)) {
      await tx.execute(sql`insert into costume_themes (costume_id, theme_id) values (${id}, ${themeId})`);
    }
    for (const { componentTypeId, isRequired } of components) {
      await tx.execute(sql`
        insert into kit_requirements (costume_id, component_type_id, is_required) values (${id}, ${componentTypeId}, ${isRequired})`);
    }
    for (const [position, url] of images.entries()) {
      await tx.execute(sql`
        insert into media_assets (costume_id, kind, url, alt, position) values (${id}, 'photo', ${url}, ${title}, ${position})`);
    }
    if (modelUrl) {
      await tx.execute(sql`
        insert into media_assets (costume_id, kind, url, alt, position) values (${id}, 'model', ${modelUrl}, ${title}, 0)`);
    }
    // Фото й моделі, які вже ніде не використовуються. Свіжі не чіпаємо: форму з ними ще можуть зберегти.
    await tx.execute(sql`
      delete from uploaded_images u
      where u.created_at < now() - interval '1 day'
        and not exists (select 1 from media_assets m where m.url = '/api/v1/files/' || u.id)`);
  }

  // Довідники

  async references(): Promise<References> {
    const { rows } = await this.db.execute<References>(sql`
      select
        (
          select coalesce(json_agg(json_build_object('id', t.id, 'name', t.name, 'description', t.description,
            'costumeCount', (select count(*) from costume_themes ct where ct.theme_id = t.id)) order by t.name), '[]')
          from themes t
        ) as "themes",
        (
          select coalesce(json_agg(json_build_object('id', ct.id, 'name', ct.name,
            'itemCount', (select count(*) from inventory_items i where i.component_type_id = ct.id),
            'costumeCount', (select count(*) from kit_requirements r where r.component_type_id = ct.id),
            'colors', (select coalesce(json_agg(distinct i.color), '[]') from inventory_items i where i.component_type_id = ct.id)
          ) order by ct.name), '[]')
          from component_types ct
        ) as "components",
        (
          select coalesce(json_agg(json_build_object('id', r.id, 'firstTypeId', r.first_type_id, 'firstColor', r.first_color,
            'secondTypeId', r.second_type_id, 'secondColor', r.second_color, 'reason', r.reason) order by r.id), '[]')
          from compatibility_rules r
        ) as "rules",
        (
          select coalesce(json_agg(json_build_object('fromDays', d.from_days, 'percent', d.percent) order by d.from_days), '[]')
          from discounts d
        ) as "discounts"`);
    return rows[0]!;
  }

  async saveTheme(admin: Profile, id: number | null, { name, description }: ThemeInput): Promise<void> {
    const work = this.db.transaction(async (tx) => {
      const { rowCount } = await tx.execute(
        id === null
          ? sql`insert into themes (slug, name, description) values (${slugOf(name)}, ${name}, ${description})`
          : sql`update themes set name = ${name}, description = ${description} where id = ${id}`,
      );
      if (!rowCount) throw new NotFoundException('Такої тематики немає');
      await audit(tx, admin, `${id === null ? 'Додано' : 'Змінено'} тематику «${name}»`, '/manager/references');
    });
    await explain(work, { [UNIQUE_VIOLATION]: 'Така тематика вже є' });
  }

  async deleteTheme(admin: Profile, id: number): Promise<void> {
    const work = this.db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ name: string }>(sql`delete from themes where id = ${id} returning name`);
      if (rows[0]) await audit(tx, admin, `Видалено тематику «${rows[0].name}»`);
    });
    await explain(work, { [FOREIGN_KEY_VIOLATION]: 'Спершу приберіть цю тематику з костюмів' });
  }

  async saveComponent(admin: Profile, id: number | null, { name }: ComponentInput): Promise<void> {
    const work = this.db.transaction(async (tx) => {
      const { rowCount } = await tx.execute(
        id === null
          ? sql`insert into component_types (slug, name) values (${slugOf(name)}, ${name})`
          : sql`update component_types set name = ${name} where id = ${id}`,
      );
      if (!rowCount) throw new NotFoundException('Такого виду речей немає');
      await audit(tx, admin, `${id === null ? 'Додано' : 'Змінено'} вид речей «${name}»`, '/manager/references');
    });
    await explain(work, { [UNIQUE_VIOLATION]: 'Такий вид речей уже є' });
  }

  async deleteComponent(admin: Profile, id: number): Promise<void> {
    const work = this.db.transaction(async (tx) => {
      await tx.execute(sql`delete from compatibility_rules where ${id} in (first_type_id, second_type_id)`);
      const { rows } = await tx.execute<{ name: string }>(sql`delete from component_types where id = ${id} returning name`);
      if (rows[0]) await audit(tx, admin, `Видалено вид речей «${rows[0].name}»`);
    });
    await explain(work, { [FOREIGN_KEY_VIOLATION]: 'Цей вид є в комплектах костюмів або на складі' });
  }

  async addRule(admin: Profile, rule: RuleInput): Promise<void> {
    const work = this.db.transaction(async (tx) => {
      const { firstTypeId, firstColor, secondTypeId, secondColor, reason } = rule;
      // Правило діє в обидва боки, тому шукаємо й обернену пару.
      const { rows } = await tx.execute(sql`
        select 1 from compatibility_rules
        where (first_type_id, first_color, second_type_id, second_color) in
          ((${firstTypeId}, ${firstColor}, ${secondTypeId}, ${secondColor}), (${secondTypeId}, ${secondColor}, ${firstTypeId}, ${firstColor}))`);
      if (rows.length > 0) throw new ConflictException('Таке правило вже є');
      await tx.execute(sql`
        insert into compatibility_rules (first_type_id, first_color, second_type_id, second_color, reason)
        values (${firstTypeId}, ${firstColor}, ${secondTypeId}, ${secondColor}, ${reason})`);
      await audit(tx, admin, `Додано правило сумісності: ${reason}`, '/manager/references');
    });
    await explain(work, { [UNIQUE_VIOLATION]: 'Таке правило вже є', [FOREIGN_KEY_VIOLATION]: 'Такого виду речей немає' });
  }

  async deleteRule(admin: Profile, id: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ reason: string }>(
        sql`delete from compatibility_rules where id = ${id} returning reason`,
      );
      if (rows[0]) await audit(tx, admin, `Видалено правило сумісності: ${rows[0].reason}`);
    });
  }

  /** Нові знижки діють лише для нових броней: у старих ціну вже записано. */
  async setDiscounts(admin: Profile, discounts: Discount[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`delete from discounts`);
      for (const { fromDays, percent } of discounts) {
        await tx.execute(sql`insert into discounts (from_days, percent) values (${fromDays}, ${percent})`);
      }
      const list = discounts.map(({ fromDays, percent }) => `від ${fromDays} діб ${percent}%`).join(', ');
      await audit(tx, admin, `Змінено знижки: ${list || 'без знижок'}`, '/manager/discounts');
    });
  }

  // Речі

  async addItem(admin: Profile, item: NewItem): Promise<void> {
    const work = this.db.transaction(async (tx) => {
      await tx.execute(sql`
        insert into inventory_items (code, component_type_id, name, size, color, daily_price)
        values (${item.code}, ${item.componentTypeId}, ${item.name}, ${item.size}, ${item.color}, ${item.dailyPrice})`);
      await audit(tx, admin, `Додано річ ${item.code}: ${item.name}, ${item.color}`, `/manager/items?q=${item.code}`);
    });
    await explain(work, { [UNIQUE_VIOLATION]: 'Річ із таким кодом уже є', [FOREIGN_KEY_VIOLATION]: 'Такого виду речей немає' });
  }

  async updateItem(admin: Profile, id: number, { name, color, size, dailyPrice }: ItemInput): Promise<void> {
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ code: string; dailyPrice: number }>(sql`
        select code, daily_price as "dailyPrice" from inventory_items where id = ${id} for update`);
      const old = rows[0];
      if (!old) throw new NotFoundException('Такої речі немає');
      await tx.execute(sql`
        update inventory_items set name = ${name}, color = ${color}, size = ${size}, daily_price = ${dailyPrice} where id = ${id}`);
      const price = old.dailyPrice === dailyPrice ? '' : `, ціна ${hryvnias(old.dailyPrice)} → ${hryvnias(dailyPrice)}`;
      await audit(tx, admin, `Змінено річ ${old.code}${price}`, `/manager/items?q=${old.code}`);
    });
  }

  // Користувачі

  async users({ q, page }: UsersQuery): Promise<UsersPage> {
    const pattern = `%${(q ?? '').replace(/[\\%_]/g, '\\$&')}%`;
    const where = sql`p.deleted_at is null and (p.email ilike ${pattern} or p.full_name ilike ${pattern} or p.phone ilike ${pattern})`;
    const [items, total] = await Promise.all([
      this.db.execute<AdminUser>(sql`
        select p.id as "id", p.email as "email", p.full_name as "fullName", p.phone as "phone", p.role as "role",
          p.created_at as "createdAt",
          (select count(*)::int from bookings b where b.customer_id = p.id and b.status not in ('hold', 'expired')) as "bookings"
        from profiles p where ${where}
        order by p.role desc, p.created_at desc, p.id limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`),
      this.db.execute<{ total: number }>(sql`select count(*)::int as total from profiles p where ${where}`),
    ]);
    return { items: items.rows, total: total.rows[0]!.total, page, pageSize: PAGE_SIZE };
  }

  async setRole(admin: Profile, id: string, role: Role): Promise<void> {
    if (id === admin.id) throw new BadRequestException('Власну роль може змінити лише інший адміністратор');
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ email: string }>(sql`
        update profiles set role = ${role} where id = ${id} and deleted_at is null and role <> ${role} returning email`);
      const names = { client: 'клієнт', manager: 'менеджер', admin: 'адміністратор' };
      if (rows[0]) await audit(tx, admin, `${rows[0].email}: тепер ${names[role]}`, '/manager/users');
    });
  }

  // Журнал

  /** Дії адміністратора разом зі змінами статусів, які зробили працівники. */
  async log(page: number): Promise<LogPage> {
    const entries = sql`(
      select a.created_at as at, a.actor_id, a.text, a.link, a.id from audit_log a
      union all
      select h.changed_at, h.changed_by, 'Бронь №' || h.booking_id || ': ' || case h.status
          when 'confirmed' then 'схвалено' when 'issued' then 'видано' when 'returned' then 'повернено'
          when 'rejected' then 'відхилено' else 'скасовано' end,
        '/manager/bookings/' || h.booking_id, h.id
      from booking_status_history h join bookings b on b.id = h.booking_id
      where h.changed_by <> b.customer_id
    ) e`;
    const [items, total] = await Promise.all([
      this.db.execute<LogPage['items'][number]>(sql`
        select e.at as "at", coalesce(p.full_name, nullif(p.email, ''), 'Працівник') as "actor", e.text as "text", e.link as "link"
        from ${entries} join profiles p on p.id = e.actor_id
        order by e.at desc, e.id desc limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`),
      this.db.execute<{ total: number }>(sql`select count(*)::int as total from ${entries}`),
    ]);
    return { items: items.rows, total: total.rows[0]!.total, page, pageSize: PAGE_SIZE };
  }
}
