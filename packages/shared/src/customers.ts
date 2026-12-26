import { z } from 'zod';
import { AUDIENCES, type Audience } from './catalog.js';

/** Кожна наступна роль може все, що й попередня. */
export const ROLES = ['client', 'manager', 'admin'] as const;

export const hasRole = (role: Role, needed: Role) => ROLES.indexOf(role) >= ROLES.indexOf(needed);

const centimetres = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label}: вкажіть число` })
    .int(`${label}: ціле число сантиметрів`)
    .min(min, `${label}: не менше ${min} см`)
    .max(max, `${label}: не більше ${max} см`);

export const measurementsSchema = z.object({
  height: centimetres('Зріст', 100, 220),
  chest: centimetres('Груди', 50, 160),
  waist: centimetres('Талія', 40, 160),
  hips: centimetres('Стегна', 50, 170),
});

/** Мірки дитини до 15 років включно. Імені й віку не питаємо: для розміру вони не потрібні. */
export const childMeasurementsSchema = z.object({
  height: centimetres('Зріст', 45, 180),
  chest: centimetres('Груди', 30, 110),
  waist: centimetres('Талія', 30, 100),
  hips: centimetres('Стегна', 30, 115),
});
/** Самі числа. Межі перевіряє measurementIssues, коли відомо вік. */
export const rawMeasurements = z.object({
  height: centimetres('Зріст', 30, 220),
  chest: centimetres('Груди', 30, 160),
  waist: centimetres('Талія', 30, 160),
  hips: centimetres('Стегна', 30, 170),
});
export const measurementsSchemaFor = (audience: Audience) =>
  audience === 'child' ? childMeasurementsSchema : measurementsSchema;
export const audienceQuerySchema = z.object({ audience: z.enum(AUDIENCES).default('adult') });

/** Додає помилки мірок, якщо вони не для цього віку. */
export function measurementIssues(audience: Audience, measurements: unknown): { path: string[]; message: string }[] {
  const { error } = measurementsSchemaFor(audience).safeParse(measurements);
  return (error?.issues ?? []).map(({ path, message }) => ({ path: ['measurements', ...path.map(String)], message }));
}

export const profileSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  fullName: z.string().nullable(),
  phone: z.string().nullable(),
  /** Чи дублювати сповіщення листами. */
  wantsEmails: z.boolean(),
  role: z.enum(ROLES),
});

export type AudienceQuery = z.infer<typeof audienceQuerySchema>;
export type Role = (typeof ROLES)[number];
export type Measurements = z.infer<typeof measurementsSchema>;
export type Profile = z.infer<typeof profileSchema>;
