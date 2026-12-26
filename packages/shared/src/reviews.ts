import { z } from 'zod';
import { optionalText } from './input.js';

export const REVIEW_STATUSES = ['pending', 'published', 'rejected'] as const;

export const reviewRequestSchema = z.object({
  rating: z.number({ error: 'Поставте оцінку' }).int().min(1, 'Поставте оцінку').max(5),
  text: optionalText('Відгук', 1000).default(''),
});

/** Відгук автора разом зі станом перевірки. */
export const ownReviewSchema = z.object({
  rating: z.number().int(),
  text: z.string(),
  status: z.enum(REVIEW_STATUSES),
});

/** Відгук на сторінці костюма. Видно лише ім'я, без прізвища й пошти. */
export const reviewSchema = z.object({
  id: z.number().int(),
  rating: z.number().int(),
  text: z.string(),
  author: z.string(),
  date: z.string(),
});

export const moderatedReviewSchema = reviewSchema.extend({
  status: z.enum(REVIEW_STATUSES),
  bookingId: z.number().int(),
  costume: z.object({ id: z.number().int(), title: z.string() }),
});
export const moderationQuerySchema = z.object({ status: z.enum(REVIEW_STATUSES).default('pending') });
export const moderationSchema = z.object({ status: z.enum(['published', 'rejected']) });

export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export type ReviewRequest = z.infer<typeof reviewRequestSchema>;
export type Review = z.infer<typeof reviewSchema>;
export type ModeratedReview = z.infer<typeof moderatedReviewSchema>;
export type ModerationQuery = z.infer<typeof moderationQuerySchema>;
export type Moderation = z.infer<typeof moderationSchema>;
