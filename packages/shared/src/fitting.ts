import { z } from 'zod';
import { SIZES } from './catalog.js';

const range = z.object({ min: z.number().int(), max: z.number().int() });

/** Довідник: які мірки, у сантиметрах, відповідають розміру. */
export const sizeChartSchema = z.object({ size: z.enum(SIZES), height: range, chest: range, waist: range, hips: range });

export const sizeFitSchema = z.object({
  size: z.enum(SIZES),
  /** 100: усі мірки в межах розміру. */
  percent: z.number().int(),
  /** false: хоча б одна мірка надто далеко від меж, носити буде незручно. */
  isWearable: z.boolean(),
  notes: z.array(z.string()),
});

export const costumeFitSchema = z.object({
  /** false: клієнт ще не вказав мірок. */
  hasMeasurements: z.boolean(),
  /** Найкращий розмір із тих, що є в прокаті. null: жоден не підходить. */
  recommended: z.enum(SIZES).nullable(),
  sizes: z.array(sizeFitSchema),
});

export type SizeChartRow = z.infer<typeof sizeChartSchema>;
export type SizeFit = z.infer<typeof sizeFitSchema>;
export type CostumeFit = z.infer<typeof costumeFitSchema>;
