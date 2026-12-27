import { CHILD_SIZES } from '@alterwear/shared';
import { eq, inArray, sql } from 'drizzle-orm';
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
  itemDeposit,
  rentalTerms,
  sizedForChildren,
  slotOf,
  themes,
  type ComponentSeed,
  type ComponentSlug,
} from './seed-data.js';
import { families } from './seed-families.js';
import { seasonalComponents, seasonalCostumes, seasonalThemes } from './seed-seasonal.js';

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
    await seedSeasonal(tx);
    await seedFamilies(tx);
  });
}

/**
 * Накидок, корон та інших аксесуарів маємо по дві одиниці: вони одного розміру на всі сукні,
 * тож єдина корона забороняла б другу бронь навіть тоді, коли сама сукня іншого кольору.
 */
const withSpares = <T extends { code: string }>(items: T[], isShared: (item: T) => boolean): T[] => [
  ...items,
  ...items.filter(isShared).map((item) => ({ ...item, code: `${item.code}B` })),
];

const withDeposit = <T extends { dailyPrice: number }>(item: T) => ({ ...item, deposit: itemDeposit(item.dailyPrice) });

async function seedInventory(tx: Transaction): Promise<Map<string, number>> {
  await tx
    .insert(t.componentTypes)
    .values(Object.entries(components).map(([slug, { name }]) => ({ slug, name, slot: slotOf(slug) })))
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
    .values(withSpares(items, ({ size }) => size === 'ONE').map(withDeposit))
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

    const requirement = (isRequired: boolean) => (slug: string) => ({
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
    .values(slugs.map((slug) => ({ slug: childSlug(slug), name: childNames[slug], slot: slotOf(slug) })))
    .returning();
  const typeId = new Map(types.map((row) => [row.slug, row.id]));

  const items = slugs.flatMap((slug) => {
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
    });
  const cloaks = sizedForChildren.map((slug) => typeId.get(childSlug(slug)));
  await tx
    .insert(t.inventoryItems)
    .values(withSpares(items, ({ size, componentTypeId }) => size === 'ONE' || cloaks.includes(componentTypeId)).map(withDeposit));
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

/** Усі одиниці речі: кожен колір і розмір, за потреби по кілька штук. */
function unitsOf({ colors, sizes: ownSizes, count = ownSizes ? 1 : 2 }: ComponentSeed, code: string, sizes: readonly string[], price: (adult: number) => number) {
  return Object.entries(colors)
    .flatMap(([color, dailyPrice]) => sizes.map((size) => ({ size, color, dailyPrice: price(dailyPrice) })))
    .flatMap((variant) => Array.from({ length: count }, () => variant))
    .map((variant, index) => ({ ...variant, code: `${code}-${String(index + 1).padStart(3, '0')}` }));
}

/**
 * Додає сезонну колекцію: тематики, речі та костюми для дорослих і дітей.
 * Якщо її вже додано, нічого не робить: далі нею керує адміністратор.
 */
export async function seedSeasonal(tx: Transaction): Promise<void> {
  const [firstSlug] = Object.keys(seasonalComponents);
  const known = await tx.select({ id: t.componentTypes.id }).from(t.componentTypes).where(eq(t.componentTypes.slug, firstSlug!));
  if (known.length > 0) return;

  await tx.insert(t.themes).values(seasonalThemes).onConflictDoNothing({ target: t.themes.slug });
  const themeId = new Map((await tx.select().from(t.themes)).map((row) => [row.slug, row.id]));

  const wardrobe = Object.entries(seasonalComponents);
  await tx
    .insert(t.componentTypes)
    .values(
      wardrobe.flatMap(([slug, { name, childName }]) => [
        { slug, name, slot: slotOf(slug) },
        { slug: childSlug(slug), name: childName, slot: slotOf(slug) },
      ]),
    );
  const typeId = new Map((await tx.select().from(t.componentTypes)).map((row) => [row.slug, row.id]));
  await tx.insert(t.inventoryItems).values(
    wardrobe.flatMap(([slug, component]) => {
      const { name, childName, code, sizes } = component;
      return [
        ...unitsOf(component, code, sizes ?? ['ONE'], (price) => price).map((unit) => ({
          ...unit,
          name,
          componentTypeId: typeId.get(slug)!,
        })),
        ...unitsOf(component, `${code}K`, sizes ? CHILD_SIZES : ['ONE'], childPrice).map((unit) => ({
          ...unit,
          name: childName,
          componentTypeId: typeId.get(childSlug(slug))!,
        })),
      ].map(withDeposit);
    }),
  );

  for (const { image, title, description, childDescription, dailyPrice, deposit, themes: slugs, required, optional = [] } of seasonalCostumes) {
    const add = async (audience: 'adult' | 'child', adultId?: number) => {
      const isChild = audience === 'child';
      const [row] = await tx
        .insert(t.costumes)
        .values({
          title: isChild ? `${title} (для дітей)` : title,
          audience,
          adultId,
          description: isChild ? childDescription : description,
          rentalTerms: isChild ? childRentalTerms : rentalTerms,
          dailyPrice: isChild ? childPrice(dailyPrice) : dailyPrice,
          deposit: isChild ? childPrice(deposit) : deposit,
        })
        .onConflictDoNothing()
        .returning({ id: t.costumes.id });
      // Адміністратор міг уже сам додати костюм із такою назвою, тоді лишаємо його.
      if (!row) return undefined;
      const costumeId = row.id;
      const requirement = (isRequired: boolean) => (slug: string) => ({
        costumeId,
        componentTypeId: typeId.get(isChild ? childSlug(slug) : slug)!,
        isRequired,
      });
      await tx.insert(t.kitRequirements).values([...required.map(requirement(true)), ...optional.map(requirement(false))]);
      await tx.insert(t.costumeThemes).values(slugs.map((slug) => ({ costumeId, themeId: themeId.get(slug)! })));
      await tx.insert(t.mediaAssets).values({
        costumeId,
        url: `/costumes/${isChild ? 'child/' : ''}${image}.webp`,
        alt: isChild ? `Дитячий костюм «${title}»` : `Ілюстрація костюма «${title}»`,
      });
      return costumeId;
    };
    const adultId = await add('adult');
    if (adultId) await add('child', adultId);
  }
}

/** Сімейні теми. Додаємо один раз: склад уже наявних не чіпаємо. */
export async function seedFamilies(tx: Transaction): Promise<void> {
  if ((await tx.select({ id: t.familySets.id }).from(t.familySets).limit(1)).length > 0) return;
  for (const { adults, children, ...set } of families) {
    const [row] = await tx.insert(t.familySets).values(set).returning({ id: t.familySets.id });
    const urls = [...adults.map((image) => `/costumes/${image}.webp`), ...children.map((image) => `/costumes/child/${image}.webp`)];
    // Назву костюма адміністратор міг змінити, тому впізнаємо його за картинкою.
    const known = await tx
      .select({ costumeId: t.mediaAssets.costumeId, url: t.mediaAssets.url })
      .from(t.mediaAssets)
      .where(inArray(t.mediaAssets.url, urls));
    const costumeOf = new Map(known.map(({ url, costumeId }) => [url, costumeId]));
    const rows = urls.flatMap((url, position) => {
      const costumeId = costumeOf.get(url);
      return costumeId ? [{ setId: row!.id, costumeId, position }] : [];
    });
    if (rows.length > 0) await tx.insert(t.familySetCostumes).values(rows);
  }
}
