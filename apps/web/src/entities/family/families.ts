import {
  SIZES,
  type Audience,
  type Availability,
  type FamilyBooking,
  type FamilyCalendarRequest,
  type FamilyCheck,
  type FamilyCheckRequest,
  type FamilySet,
  type LookChoice,
  type Size,
} from '@alterwear/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api } from '@/shared/api/http';

/** Сімейні теми це категорія каталогу. */
export const FAMILY_CATALOG = '/catalog?for=family';

export type SetCostume = FamilySet['costumes'][number];
export const costumesFor = (set: FamilySet, audience: Audience) =>
  set.costumes.filter((costume) => costume.audience === audience);

export const familiesOptions = queryOptions({
  queryKey: ['families'],
  queryFn: ({ signal }) => api<FamilySet[]>('/families', { signal }),
  staleTime: 60_000,
});

export const familyBookingOptions = (userId: string | null, id: string) =>
  queryOptions({
    queryKey: ['me', userId, 'family-bookings', id],
    queryFn: ({ signal }) => api<FamilyBooking>(`/family-bookings/${encodeURIComponent(id)}`, { signal }),
    staleTime: 0,
  });

const live = { staleTime: 0, refetchInterval: 30_000, placeholderData: keepPreviousData } as const;

/** Дні, коли вільні костюми для всієї родини. */
export const familyCalendarOptions = (request: FamilyCalendarRequest) =>
  queryOptions({
    queryKey: ['availability', 'family', JSON.stringify(request)],
    queryFn: ({ signal }) => api<Availability>('/families/availability', { method: 'POST', body: request, signal }),
    ...live,
  });

/** Комплект, стан і ціна для кожного в родині. */
export const familyCheckOptions = (request: FamilyCheckRequest) =>
  queryOptions({
    queryKey: ['availability', 'family-check', JSON.stringify(request)],
    queryFn: ({ signal }) => api<FamilyCheck>('/families/check', { method: 'POST', body: request, signal }),
    ...live,
  });

/** mom і dad лише підписи: костюм кожен вибирає будь-який. */
const ROLES = { m: 'mom', d: 'dad', a: 'adult', k: 'child' } as const;
export type Role = (typeof ROLES)[keyof typeof ROLES];
export type Person = { role: Role; costumeId: number; size: Size | undefined; choices: LookChoice[] };

/** Родина в адресі: m:12:M:24~синій,k:14:116-122: */
export const encodePeople = (people: Person[]) =>
  people
    .map(({ role, costumeId, size = '', choices }) => {
      const colors = choices.map(({ componentId, color }) => `${componentId}~${color}`).join('+');
      return `${Object.entries(ROLES).find(([, name]) => name === role)![0]}:${costumeId}:${size}:${colors}`;
    })
    .join(',');

export const decodePeople = (text: string): Person[] =>
  text.split(',').flatMap((part) => {
    const [letter = '', id, size, colors = ''] = part.split(':');
    const role = Object.entries(ROLES).find(([key]) => key === letter)?.[1];
    const choices = colors.split('+').flatMap((choice) => {
      const [componentId, color] = choice.split('~');
      return Number(componentId) > 0 && color ? [{ componentId: Number(componentId), color }] : [];
    });
    return role && Number(id) > 0 ? [{ role, costumeId: Number(id), size: SIZES.find((item) => item === size), choices }] : [];
  });

/** Склад за замовчуванням: мама, тато й двоє дітей. */
export function startingPeople(set: FamilySet): Person[] {
  const [mom, dad] = costumesFor(set, 'adult');
  const [first, second = first] = costumesFor(set, 'child');
  const person = (role: Role, costume: SetCostume | undefined): Person[] =>
    costume ? [{ role, costumeId: costume.id, size: undefined, choices: [] }] : [];
  return [...person('mom', mom), ...person('dad', dad), ...person('child', first), ...person('child', second)];
}
