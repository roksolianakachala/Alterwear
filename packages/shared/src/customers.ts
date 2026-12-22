import { z } from 'zod';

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

export const profileSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  fullName: z.string().nullable(),
  phone: z.string().nullable(),
  /** Чи дублювати сповіщення листами. */
  wantsEmails: z.boolean(),
  role: z.enum(ROLES),
});

export type Role = (typeof ROLES)[number];
export type Measurements = z.infer<typeof measurementsSchema>;
export type Profile = z.infer<typeof profileSchema>;
