import { CHILD_SIZES, type CatalogPage, type CostumeDetails, type Theme } from '@alterwear/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inventoryItems } from '../src/db/schema.js';
import { seasonalCostumes, seasonalThemes } from '../src/db/seed-seasonal.js';
import { seedSeasonal } from '../src/db/seed-database.js';
import { startApp, type TestApp } from './app.js';

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(() => test?.app.close());
const get = async <T>(path: string) => (await request(test.app.getHttpServer()).get(`/api/v1${path}`).expect(200)).body as T;

describe('сезонна колекція', () => {
  it('кожну нову тематику видно у фільтрах, і в ній є костюми', async () => {
    const themes = await get<Theme[]>('/themes');
    for (const { slug } of seasonalThemes) {
      expect(themes.find((theme) => theme.slug === slug)!.costumeCount).toBeGreaterThan(0);
      expect((await get<CatalogPage>(`/costumes?theme=${slug}`)).total).toBeGreaterThan(0);
    }
  });

  it('кожен костюм повний і для дорослого, і для дитини', async () => {
    const { items } = await get<CatalogPage>('/costumes?audience=adult&pageSize=48');
    for (const { title, image, required } of seasonalCostumes) {
      const adult = await get<CostumeDetails>(`/costumes/${items.find((item) => item.title === title)!.id}`);
      const child = await get<CostumeDetails>(`/costumes/${adult.pairId}`);
      expect(adult.imageUrl).toBe(`/costumes/${image}.webp`);
      expect(child.imageUrl).toBe(`/costumes/child/${image}.webp`);
      expect(adult.sizes.length, title).toBeGreaterThan(0);
      expect(child.sizes, title).toEqual([...CHILD_SIZES]);
      expect(child.dailyPrice).toBeLessThan(adult.dailyPrice);
      expect(adult.components.filter((part) => part.required)).toHaveLength(required.length);
    }
  });

  it('повторний запуск нічого не додає', async () => {
    const before = await test.db.$count(inventoryItems);
    await test.db.transaction(seedSeasonal);
    expect(await test.db.$count(inventoryItems)).toBe(before);
  });
});
