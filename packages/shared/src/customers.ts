import { z } from 'zod';
import { AUDIENCES, type Audience } from './catalog.js';

/** Кожна наступна роль може все, що й попередня. */
export const ROLES = ['client', 'manager', 'admin'] as const;

export const hasRole = (role: Role, needed: Role) => ROLES.indexOf(role) >= ROLES.indexOf(needed);

const centimetres = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label}: вкажіть число цифрами` })
    .int(`${label}: ціле число сантиметрів`)
    .min(min, `${label}: від ${min} до ${max} см`)
    .max(max, `${label}: від ${min} до ${max} см`);

/** Порівнювати мірки є сенс, коли кожна з них сама по собі правильна. */
const isEachValid = ({ issues }: { issues: unknown[] }) => issues.length === 0;

/** Чи може бути така фігура: ловить переплутані поля й зайві цифри, а не незвичну будову тіла. */
function checkProportions(
  { height, chest, waist, hips }: Record<'height' | 'chest' | 'waist' | 'hips', number>,
  ctx: z.RefinementCtx,
) {
  const girths = [
    ['chest', 'Груди', chest],
    ['waist', 'Талія', waist],
    ['hips', 'Стегна', hips],
  ] as const;
  for (const [name, label, value] of girths) {
    if (value < height * 0.28 || value > height * 1.15)
      ctx.addIssue({
        code: 'custom',
        path: [name],
        message: `${label}: ${value} см не буває при зрості ${height} см. Перевірте обидва числа.`,
      });
  }
  if (waist > Math.min(chest, hips) + 45)
    ctx.addIssue({ code: 'custom', path: ['waist'], message: 'Талія набагато більша за груди чи стегна. Перевірте числа.' });
  if (Math.abs(chest - hips) > 60)
    ctx.addIssue({ code: 'custom', path: ['hips'], message: 'Груди й стегна надто різняться. Перевірте числа.' });
}

export const measurementsSchema = z
  .object({
    height: centimetres('Зріст', 100, 230),
    chest: centimetres('Груди', 50, 160),
    waist: centimetres('Талія', 40, 160),
    hips: centimetres('Стегна', 50, 170),
  })
  .superRefine(checkProportions, { when: isEachValid });

/** Мірки дитини до 15 років включно. Імені й віку не питаємо: для розміру вони не потрібні. */
export const childMeasurementsSchema = z
  .object({
    height: centimetres('Зріст', 45, 180),
    chest: centimetres('Груди', 30, 110),
    waist: centimetres('Талія', 30, 100),
    hips: centimetres('Стегна', 30, 115),
  })
  .superRefine(checkProportions, { when: isEachValid });
const rawNumber = (label: string) => z.number({ error: `${label}: вкажіть число цифрами` });
/** Самі числа. Межі перевіряє measurementIssues, коли відомо вік. */
export const rawMeasurements = z.object({
  height: rawNumber('Зріст'),
  chest: rawNumber('Груди'),
  waist: rawNumber('Талія'),
  hips: rawNumber('Стегна'),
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
