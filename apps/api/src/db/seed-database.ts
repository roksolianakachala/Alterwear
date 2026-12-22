import { sql } from 'drizzle-orm';
import type { Database } from './client.js';
import * as t from './schema.js';
import { compatibilityRules, components, costumes, rentalTerms, themes, type ComponentSlug } from './seed-data.js';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * Можна запускати повторно: наявні костюми й броні не змінюються,
 * додаються лише нові речі та правила, а ціни речей оновлюються.
 */
export async function seedDatabase(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    const typeId = await seedInventory(tx);
    if ((await tx.select({ id: t.costumes.id }).from(t.costumes).limit(1)).length === 0) {
      await seedCostumes(tx, typeId);
    }
  });
}

async function seedInventory(tx: Transaction): Promise<Map<string, number>> {
  await tx
    .insert(t.componentTypes)
    .values(Object.entries(components).map(([slug, { name }]) => ({ slug, name })))
    .onConflictDoNothing({ target: t.componentTypes.slug });
  const typeId = new Map((await tx.select().from(t.componentTypes)).map((row) => [row.slug, row.id]));

  const items = Object.entries(components).flatMap(([slug, component]) => {
    const sizes: readonly string[] = 'sizes' in component ? component.sizes : ['ONE'];
    return Object.entries(component.colors)
      .flatMap(([color, dailyPrice]) => sizes.map((size) => ({ size, color, dailyPrice })))
      .map((variant, index) => ({
        ...variant,
        code: `${component.code}-${String(index + 1).padStart(3, '0')}`,
        componentTypeId: typeId.get(slug)!,
        name: component.name,
      }));
  });
  await tx
    .insert(t.inventoryItems)
    .values(items)
    .onConflictDoUpdate({ target: t.inventoryItems.code, set: { dailyPrice: sql`excluded.daily_price` } });

  await tx
    .insert(t.compatibilityRules)
    .values(
      compatibilityRules.map(({ first, second, reason }) => ({
        firstTypeId: typeId.get(first[0])!,
        firstColor: first[1],
        secondTypeId: typeId.get(second[0])!,
        secondColor: second[1],
        reason,
      })),
    )
    .onConflictDoNothing();
  return typeId;
}

async function seedCostumes(tx: Transaction, typeId: Map<string, number>): Promise<void> {
  const themeRows = await tx.insert(t.themes).values([...themes]).returning();
  const themeId = new Map(themeRows.map((row) => [row.slug, row.id]));

  for (const costume of costumes) {
    const [row] = await tx
      .insert(t.costumes)
      .values({
        title: costume.title,
        description: costume.description,
        rentalTerms,
        dailyPrice: costume.dailyPrice,
        deposit: costume.deposit,
      })
      .returning({ id: t.costumes.id });
    const costumeId = row!.id;

    const requirement = (isRequired: boolean) => (slug: ComponentSlug) => ({
      costumeId,
      componentTypeId: typeId.get(slug)!,
      isRequired,
    });
    await tx
      .insert(t.kitRequirements)
      .values([...costume.required.map(requirement(true)), ...(costume.optional ?? []).map(requirement(false))]);
    await tx.insert(t.costumeThemes).values(costume.themes.map((slug) => ({ costumeId, themeId: themeId.get(slug)! })));
    await tx.insert(t.mediaAssets).values({
      costumeId,
      url: `/costumes/${costume.image}.svg`,
      alt: `Ілюстрація костюма «${costume.title}»`,
    });
  }
}
