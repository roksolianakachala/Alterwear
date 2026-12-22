import type { Database } from './client.js';
import * as t from './schema.js';
import { components, costumes, rentalTerms, themes, type ComponentSlug } from './seed-data.js';

/** Заповнює порожню базу. Якщо костюми вже є, нічого не змінює. */
export async function seedDatabase(db: Database): Promise<boolean> {
  return db.transaction(async (tx) => {
    if ((await tx.select({ id: t.costumes.id }).from(t.costumes).limit(1)).length > 0) return false;

    const themeRows = await tx.insert(t.themes).values([...themes]).returning();
    const themeId = new Map(themeRows.map((row) => [row.slug, row.id]));

    const typeRows = await tx
      .insert(t.componentTypes)
      .values(Object.entries(components).map(([slug, { name }]) => ({ slug, name })))
      .returning();
    const typeId = new Map(typeRows.map((row) => [row.slug, row.id]));

    for (const [slug, component] of Object.entries(components)) {
      const sizes: readonly string[] = 'sizes' in component ? component.sizes : ['ONE'];
      const variants = sizes.flatMap((size) => component.colors.map((color) => ({ size, color })));
      await tx.insert(t.inventoryItems).values(
        variants.map(({ size, color }, index) => ({
          code: `${component.code}-${String(index + 1).padStart(3, '0')}`,
          componentTypeId: typeId.get(slug)!,
          name: component.name,
          size,
          color,
          dailyPrice: component.price,
        })),
      );
    }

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
    return true;
  });
}
