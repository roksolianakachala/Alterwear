import { z } from 'zod';
import { optionalText } from './input.js';

export const REQUEST_KINDS = ['extension', 'replacement'] as const;
export const REQUEST_STATUSES = ['pending', 'accepted', 'declined', 'cancelled'] as const;

/** Прохання клієнта, які не вдалося виконати автоматично, розглядає працівник. */
export const clientRequestSchema = z.object({
  id: z.number().int(),
  kind: z.enum(REQUEST_KINDS),
  status: z.enum(REQUEST_STATUSES),
  /** Для заміни: яку річ. */
  itemId: z.number().int().nullable(),
  /** Для продовження: новий день повернення та доплата. */
  endDate: z.string().nullable(),
  extraPrice: z.number().int().nullable(),
  comment: z.string(),
  answer: z.string().nullable(),
});

const comment = optionalText('Коментар', 300).default('');
export const newClientRequestSchema = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('extension'), endDate: z.iso.date('Виберіть дату'), comment }),
    z.object({
      kind: z.literal('replacement'),
      itemId: z.number({ error: 'Виберіть річ' }).int().positive(),
      /** Річ із запропонованих: таку заміну система робить одразу. */
      newItemId: z.number().int().positive().optional(),
      comment,
    }),
  ])
  .superRefine((request, ctx) => {
    if (request.kind === 'replacement' && !request.newItemId && !/\p{L}{2}/u.test(request.comment)) {
      ctx.addIssue({ code: 'custom', path: ['comment'], message: 'Напишіть словами, що не так із річчю' });
    }
  });

/** Менеджер погоджує або відхиляє, клієнт може відкликати. */
export const clientRequestDecisionSchema = z.object({
  status: z.enum(['accepted', 'declined', 'cancelled']),
  answer: optionalText('Відповідь', 300).default(''),
});

/** Дні, до яких можна продовжити оренду, і доплата за кожен варіант. */
export const extensionOptionsSchema = z.array(z.object({ endDate: z.string(), extraPrice: z.number().int() }));

export type ClientRequest = z.infer<typeof clientRequestSchema>;
export type NewClientRequest = z.infer<typeof newClientRequestSchema>;
export type ClientRequestDecision = z.infer<typeof clientRequestDecisionSchema>;
export type ExtensionOptions = z.infer<typeof extensionOptionsSchema>;
