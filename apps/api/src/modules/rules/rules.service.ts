import { Inject, Injectable } from '@nestjs/common';
import type { Profile, RentalRules } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { DB } from '../../db/database.module.js';
import { audit } from '../admin/audit.js';
import { loadRules } from './rules.store.js';

const labels: Record<keyof RentalRules, string> = {
  autoConfirm: 'автопідтвердження',
  holdMinutes: 'резерв, хв',
  maxActiveHolds: 'резервів на клієнта',
  minRentalDays: 'найменший строк, діб',
  maxRentalDays: 'найбільший строк, діб',
  horizonDays: 'бронювання наперед, днів',
  preparationDays: 'підготовка, днів',
  cleaningDays: 'чищення, днів',
  freeCancelDays: 'безкоштовне скасування, днів до видачі',
  lateCancelPercent: 'пізнє скасування, %',
  closeNoShow: 'закривати незабрані',
  autoExtend: 'автопродовження',
  autoExtendDays: 'автопродовження, до діб',
  autoReplace: 'автозаміна',
  maxReplacementPercent: 'дорожча заміна, до %',
  replaceWithinDays: 'шукати заміну, за днів',
  replacementAnswerHours: 'відповідь на заміну, год',
  lateFeePercent: 'доба запізнення, %',
  tailoringDays: 'пошиття, днів',
  tailoringCapacity: 'замовлень на пошиття одночасно',
  tailoringSharePercent: 'частка клієнта в пошитті, %',
  tailoringDailyPercent: 'доба оренди від вартості пошиття, %',
  tailoringDepositPercent: 'застава від вартості пошиття, %',
  tailoringPrepayDays: 'чекати на передоплату, днів',
};
const show = (value: number | boolean) => (typeof value === 'boolean' ? (value ? 'так' : 'ні') : String(value));

@Injectable()
export class RulesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  current(): Promise<RentalRules> {
    return loadRules(this.db);
  }

  async save(admin: Profile, next: RentalRules): Promise<RentalRules> {
    await this.db.transaction(async (tx) => {
      // Два адміністратори зберігають по черзі, щоб журнал показував справжні зміни.
      await tx.execute(sql`lock table business_rules in share row exclusive mode`);
      const old = await loadRules(tx);
      const changed = (Object.keys(labels) as (keyof RentalRules)[]).filter((key) => old[key] !== next[key]);
      if (changed.length === 0) return;
      for (const key of changed) {
        await tx.execute(sql`
          insert into business_rules (key, value, updated_by) values (${key}, ${JSON.stringify(next[key])}::jsonb, ${admin.id})
          on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`);
      }
      const text = changed.map((key) => `${labels[key]}: ${show(old[key])} → ${show(next[key])}`).join('; ');
      await audit(tx, admin, `Змінено правила прокату. ${text}`, '/manager/rules');
    });
    return this.current();
  }
}
