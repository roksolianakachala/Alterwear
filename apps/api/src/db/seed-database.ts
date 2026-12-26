import { CHILD_SIZES } from '@alterwear/shared';
import { eq, sql } from 'drizzle-orm';
import type { Database } from './client.js';
import * as t from './schema.js';
import {
  CHILD_PRICE,
  childDescriptions,
  childNames,
  childRentalTerms,
  compatibilityRules,
  components,
  costumes,
  rentalTerms,
  sizedForChildren,
  themes,
  type ComponentSlug,
} from './seed-data.js';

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
    await seedChildren(tx);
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

const childSlug = (slug: string) => `child-${slug}`;
/** Дитячі ціни округлюємо до десяти гривень. */
const childPrice = (price: number) => Math.round((price * CHILD_PRICE) / 1000) * 1000;

/**
 * Додає дитячу версію до кожного костюма з каталогу. Якщо хоч одна вже є, нічого не робить:
 * далі дитячими костюмами керує адміністратор.
 */
export async function seedChildren(tx: Transaction): Promise<void> {
  const existing = await tx.select({ id: t.costumes.id }).from(t.costumes).where(eq(t.costumes.audience, 'child')).limit(1);
  if (existing.length > 0) return;

  const slugs = Object.keys(components) as ComponentSlug[];
  const types = await tx
    .insert(t.componentTypes)
    .values(slugs.map((slug) => ({ slug: childSlug(slug), name: childNames[slug] })))
    .returning();
  const typeId = new Map(types.map((row) => [row.slug, row.id]));

  await tx.insert(t.inventoryItems).values(
    slugs.flatMap((slug) => {
      const component = components[slug];
      const sizes = 'sizes' in component || sizedForChildren.includes(slug) ? CHILD_SIZES : ['ONE'];
      return Object.entries(component.colors)
        .flatMap(([color, price]) => sizes.map((size) => ({ size, color, dailyPrice: childPrice(price) })))
        .map((variant, index) => ({
          ...variant,
          code: `${component.code}K-${String(index + 1).padStart(3, '0')}`,
          componentTypeId: typeId.get(childSlug(slug))!,
          name: childNames[slug],
        }));
    }),
  );
  await tx.insert(t.compatibilityRules).values(
    compatibilityRules.map(({ first, second, reason }) => ({
      firstTypeId: typeId.get(childSlug(first[0]))!,
      firstColor: first[1],
      secondTypeId: typeId.get(childSlug(second[0]))!,
      secondColor: second[1],
      reason,
    })),
  );

  for (const { image, required, optional = [] } of costumes) {
    // Назву й ціну адміністратор міг змінити, тому дорослий костюм упізнаємо за картинкою.
    const { rows } = await tx.execute<{ id: number; title: string; dailyPrice: number; deposit: number; isPublished: boolean }>(sql`
      select c.id::int as "id", c.title as "title", c.daily_price as "dailyPrice", c.deposit as "deposit", c.is_published as "isPublished"
      from costumes c join media_assets m on m.costume_id = c.id
      where m.url like ${`/costumes/${image}.%`} order by c.id limit 1`);
    const adult = rows[0];
    if (!adult) continue;
    const title = `${adult.title} (для дітей)`;
    const [child] = await tx
      .insert(t.costumes)
      .values({
        title,
        audience: 'child',
        adultId: adult.id,
        description: childDescriptions[image]!,
        rentalTerms: childRentalTerms,
        dailyPrice: Math.max(1000, childPrice(adult.dailyPrice)),
        deposit: childPrice(adult.deposit),
        isPublished: adult.isPublished,
      })
      .onConflictDoNothing()
      .returning({ id: t.costumes.id });
    if (!child) continue;
    const costumeId = child.id;
    await tx.insert(t.kitRequirements).values([
      ...required.map((slug) => ({ costumeId, componentTypeId: typeId.get(childSlug(slug))!, isRequired: true })),
      ...optional.map((slug) => ({ costumeId, componentTypeId: typeId.get(childSlug(slug))!, isRequired: false })),
    ]);
    await tx.execute(sql`
      insert into costume_themes (costume_id, theme_id)
      select ${costumeId}, theme_id from costume_themes where costume_id = ${adult.id}`);
    await tx
      .insert(t.mediaAssets)
      .values({ costumeId, url: `/costumes/child/${image}.webp`, alt: `Дитячий костюм «${adult.title}»` });
  }
}
