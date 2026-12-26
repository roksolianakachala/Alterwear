import { z } from 'zod';
import { reasonText } from './input.js';

/** Одна перевірка автоматичного рішення: що перевіряли та чи все гаразд. */
export const checkSchema = z.object({ text: z.string(), passed: z.boolean() });

/** Випадки, які система не може вирішити сама. */
export const EXCEPTION_KINDS = ['confirmation', 'replacement', 'extension', 'overdue', 'no_show', 'failure', 'sewing'] as const;

export const exceptionSchema = z.object({
  id: z.number().int(),
  kind: z.enum(EXCEPTION_KINDS),
  text: z.string(),
  details: z.array(checkSchema),
  bookingId: z.number().int(),
  customer: z.string(),
  costume: z.string(),
  startDate: z.string(),
  createdAt: z.string(),
  resolvedAt: z.string().nullable(),
  /** Порожньо, якщо випадок закрила система. */
  resolvedBy: z.string().nullable(),
  resolution: z.string().nullable(),
});
export const exceptionsQuerySchema = z.object({
  state: z.enum(['open', 'resolved']).default('open'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export const exceptionsPageSchema = z.object({
  items: z.array(exceptionSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
/** Кожне ручне втручання має пояснення для журналу. */
export const resolutionSchema = z.object({ resolution: reasonText('Напишіть, що ви зробили, хоча б одним словом') });

export const decisionSchema = z.object({
  at: z.string(),
  /** null: рішення ухвалила система. */
  actor: z.string().nullable(),
  text: z.string(),
  link: z.string().nullable(),
  details: z.array(checkSchema),
});

/** Стан прокату: що зробила система й де потрібна людина. */
export const overviewSchema = z.object({
  openExceptions: z.number().int(),
  today: z.object({
    toIssue: z.number().int(),
    toReturn: z.number().int(),
    overdue: z.number().int(),
    cleaning: z.number().int(),
    repair: z.number().int(),
    /** Заявки на пошиття, які чекають на майстра. */
    tailoring: z.number().int(),
  }),
  /** За останні 30 днів. */
  automation: z.object({
    confirmedAuto: z.number().int(),
    confirmedManually: z.number().int(),
    extendedAuto: z.number().int(),
    replacedAuto: z.number().int(),
    closedAuto: z.number().int(),
    exceptions: z.number().int(),
  }),
  decisions: z.array(decisionSchema),
});

export type Check = z.infer<typeof checkSchema>;
export type ExceptionKind = (typeof EXCEPTION_KINDS)[number];
export type RentalException = z.infer<typeof exceptionSchema>;
export type ExceptionsQuery = z.infer<typeof exceptionsQuerySchema>;
export type ExceptionsPage = z.infer<typeof exceptionsPageSchema>;
export type AutomationDecision = z.infer<typeof decisionSchema>;
export type Overview = z.infer<typeof overviewSchema>;
