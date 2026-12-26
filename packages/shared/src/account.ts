import { z } from 'zod';
import { profileSchema } from './customers.js';
import { emailAddress, newPassword, personName, phoneNumber } from './input.js';

export const signInSchema = z.object({
  fullName: z.string(),
  email: emailAddress,
  password: z.string().min(1, 'Вкажіть пароль'),
});
export const signUpSchema = z.object({ fullName: personName, email: emailAddress, password: newPassword });
export const forgotPasswordSchema = z.object({ email: emailAddress });
export const newPasswordSchema = z.object({ password: newPassword });

export const profileUpdateSchema = z.object({
  fullName: personName,
  /** Порожній рядок прибирає номер. */
  phone: phoneNumber,
  wantsEmails: z.boolean().optional(),
});

export const notificationSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  text: z.string(),
  /** Сторінка, якої стосується сповіщення. */
  link: z.string().nullable(),
  isRead: z.boolean(),
  createdAt: z.string(),
});
export const notificationsSchema = z.object({ unread: z.number().int(), items: z.array(notificationSchema) });
/** Позначає прочитаними всі сповіщення до цього включно: новіших людина ще не бачила. */
export const notificationsReadSchema = z.object({ upTo: z.number().int().positive() });

/** Усе, що сервіс знає про клієнта. */
export const accountExportSchema = z.object({
  profile: profileSchema,
  measurements: z.unknown(),
  childMeasurements: z.unknown(),
  bookings: z.array(z.unknown()),
  favorites: z.array(z.unknown()),
  tailoring: z.array(z.unknown()),
  looks: z.array(z.unknown()),
  notifications: z.array(z.unknown()),
});

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
export type Notification = z.infer<typeof notificationSchema>;
export type Notifications = z.infer<typeof notificationsSchema>;
export type NotificationsRead = z.infer<typeof notificationsReadSchema>;
export type AccountExport = z.infer<typeof accountExportSchema>;
