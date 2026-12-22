import { hasRole, type BookingStatus, type Role } from '@alterwear/shared';

/** Єдине місце, де записано, хто й куди може перевести бронь. */
const TRANSITIONS: Record<BookingStatus, Partial<Record<BookingStatus, readonly Role[]>>> = {
  hold: { pending: ['client'], cancelled: ['client'] },
  pending: { confirmed: ['manager'], rejected: ['manager'], cancelled: ['client', 'manager'] },
  confirmed: { issued: ['manager'], cancelled: ['client', 'manager'] },
  issued: { returned: ['manager'] },
  returned: {},
  cancelled: {},
  rejected: {},
  expired: {},
};

export const canChangeStatus = (from: BookingStatus, to: BookingStatus, role: Role): boolean =>
  TRANSITIONS[from][to]?.includes(hasRole(role, 'manager') ? 'manager' : 'client') ?? false;

/** Після цих статусів речі знову вільні. */
export const releasesItems = (status: BookingStatus): boolean =>
  status === 'cancelled' || status === 'rejected' || status === 'expired';
