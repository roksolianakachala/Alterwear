import { hasRole, type BookingStatus, type Role } from '@alterwear/shared';

/** system: автоматичне рішення після перевірок. */
type Actor = 'client' | 'manager' | 'system';

/** Єдине місце, де записано, хто й куди може перевести бронь. */
const TRANSITIONS: Record<BookingStatus, Partial<Record<BookingStatus, readonly Actor[]>>> = {
  // pending: нестандартний випадок, який система передала працівнику.
  hold: { confirmed: ['system'], pending: ['system'], expired: ['system'], cancelled: ['client'] },
  pending: { confirmed: ['system', 'manager'], rejected: ['manager'], cancelled: ['client', 'manager', 'system'] },
  confirmed: { issued: ['manager'], cancelled: ['client', 'manager', 'system'] },
  issued: { returned: ['manager'] },
  returned: {},
  cancelled: {},
  rejected: {},
  expired: {},
};

export const canChangeStatus = (from: BookingStatus, to: BookingStatus, by: Role | 'system'): boolean =>
  TRANSITIONS[from][to]?.includes(by === 'system' ? by : hasRole(by, 'manager') ? 'manager' : 'client') ?? false;

/** Після цих статусів речі знову вільні. */
export const releasesItems = (status: BookingStatus): boolean =>
  status === 'cancelled' || status === 'rejected' || status === 'expired';
