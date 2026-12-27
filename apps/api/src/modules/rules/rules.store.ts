import { BadRequestException } from '@nestjs/common';
import { kyivDate, rentalPeriodIssues, rentalRulesSchema, type RentalRules } from '@alterwear/shared';
import { sql } from 'drizzle-orm';
import type { DatabaseExecutor } from '../../db/client.js';

/** Діючі правила: збережені адміністратором, а де їх немає, значення за замовчуванням. */
export async function loadRules(db: DatabaseExecutor): Promise<RentalRules> {
  const { rows } = await db.execute<{ key: string; value: unknown }>(sql`select key, value from business_rules`);
  return rentalRulesSchema.parse(Object.fromEntries(rows.map(({ key, value }) => [key, value])));
}

/** Відхиляє строк, який не відповідає діючим правилам прокату. */
export function checkPeriod(rules: RentalRules, from: string, to: string) {
  const [issue] = rentalPeriodIssues(from, to, kyivDate(), rules);
  if (issue) {
    throw new BadRequestException({ statusCode: 400, message: issue.message, issues: [issue] });
  }
}
