import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  rentalDays,
  type Discount,
  type LookRequest,
  type LookResult,
  type SavedLook,
  type SavedLookRequest,
} from '@alterwear/shared';
import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { calculatePrice } from '../booking/domain/pricing.js';
import { discountsJson } from '../booking/infrastructure/discounts.sql.js';
import { audienceOfType, itemFits, occupiedPeriod } from '../inventory/infrastructure/availability.sql.js';
import { loadConflictReasons, loadKitPositions } from '../inventory/infrastructure/kit-candidates.js';
import { checkPeriod, loadRules } from '../rules/rules.store.js';
import { composeLook } from './domain/compose-look.js';

const MAX_SAVED = 30;

@Injectable()
export class LooksService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async compose({ costumeId, size, from, to, choices }: LookRequest): Promise<LookResult> {
    const { rows } = await this.db.execute<{ dailyPrice: number; deposit: number; discounts: Discount[] }>(sql`
      select daily_price as "dailyPrice", deposit, ${discountsJson} as "discounts" from costumes where id = ${costumeId} and is_published`);
    if (from && to) checkPeriod(await loadRules(this.db), from, to);
    const tariff = rows[0];
    if (!tariff) throw new NotFoundException('Такого костюма немає');

    const load = (period?: SQL) =>
      loadKitPositions(this.db, { positions: sql`r.costume_id = ${costumeId}`, matches: itemFits(size), period });
    const [all, free, conflictOf] = await Promise.all([
      load(),
      from && to ? load(occupiedPeriod(from, to)) : null,
      loadConflictReasons(this.db),
    ]);
    const freeIds = new Set((free ?? all).flatMap(({ items }) => items.map((item) => item.id)));
    const { parts, problems, items } = composeLook(
      all.map((position) => ({ ...position, freeIds })),
      choices,
      conflictOf,
    );
    if (!items) return { parts, problems, look: null };

    return {
      parts,
      problems,
      look: {
        choices: items.map((item) => ({ componentId: item.componentTypeId, color: item.color })),
        items: items.map(({ id, code, name, color, size }) => ({ id, code, name, color, size })),
        price: calculatePrice({
          days: from && to ? rentalDays(from, to) : 1,
          costumeDailyPrice: tariff.dailyPrice,
          surcharges: items.map((item) => item.surcharge),
          extrasDailyPrices: items.filter((item) => !item.isRequired).map((item) => item.dailyPrice),
          deposit: tariff.deposit,
          discounts: tariff.discounts,
        }),
      },
    };
  }

  async list(profileId: string): Promise<SavedLook[]> {
    const { rows } = await this.db.execute<SavedLook>(sql`
      select l.id::int as "id", l.name as "name", l.size as "size",
        coalesce(c.audience, (${audienceOfType(sql`(l.choices -> 0 ->> 'componentId')::bigint`)}), 'adult') as "audience",
        (
          select coalesce(json_agg(json_build_object(
            'componentId', ct.id, 'color', choice ->> 'color', 'size', choice ->> 'size', 'name', ct.name
          ) order by position), '[]')
          from jsonb_array_elements(l.choices) with ordinality as chosen(choice, position)
          join component_types ct on ct.id = (choice ->> 'componentId')::bigint
        ) as "choices",
        case when c.id is not null then json_build_object('id', c.id, 'title', c.title, 'imageUrl', (
          select m.url from media_assets m where m.costume_id = c.id and m.kind = 'photo' order by m.position, m.id limit 1
        )) end as "costume"
      from saved_looks l left join costumes c on c.id = l.costume_id
      where l.profile_id = ${profileId} and (l.costume_id is null or c.is_published)
      order by l.created_at desc, l.id desc`);
    return rows;
  }

  async save(profileId: string, look: SavedLookRequest): Promise<void> {
    const { rows } = await this.db.execute<{ count: number }>(sql`
      select count(*)::int as count from saved_looks where profile_id = ${profileId}`);
    if (rows[0]!.count >= MAX_SAVED)
      throw new ConflictException(`Можна зберегти не більше ${MAX_SAVED} образів. Видаліть зайві.`);
    if ('parts' in look) {
      await this.db.execute(sql`
        insert into saved_looks (profile_id, name, choices) values (${profileId}, ${look.name}, ${JSON.stringify(look.parts)}::jsonb)`);
      return;
    }
    const { costumeId, name, size, choices } = look;
    const { rowCount } = await this.db.execute(sql`
      insert into saved_looks (profile_id, costume_id, name, size, choices)
      select ${profileId}, c.id, ${name}, ${size}, ${JSON.stringify(choices)}::jsonb
      from costumes c where c.id = ${costumeId} and c.is_published`);
    if (!rowCount) throw new NotFoundException('Такого костюма немає');
  }

  async remove(profileId: string, id: number): Promise<void> {
    await this.db.execute(sql`delete from saved_looks where id = ${id} and profile_id = ${profileId}`);
  }
}
