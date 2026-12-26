import { audienceOf, MAX_FAMILY, MIN_FAMILY, type Audience, type FamilyMember, type FamilySet } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import {
  costumesFor,
  decodePeople,
  encodePeople,
  familiesOptions,
  startingPeople,
  type Person,
  type Role,
  type SetCostume,
} from '@/entities/family/families';

export const audienceOfRole = (role: Role): Audience => (role === 'child' ? 'child' : 'adult');

/** Людина разом із костюмом, який їй вибрали. */
export type Relative = Person & { costume: SetCostume; label: string };

function labelOf(person: Person, index: number, people: Person[]) {
  if (person.role === 'mom') return 'Мама';
  if (person.role === 'dad') return 'Тато';
  const number = people.slice(0, index + 1).filter(({ role }) => role === person.role).length;
  return person.role === 'child' ? `Дитина ${number}` : `Дорослий ${number}`;
}

/** Склад родини, костюми й дати. Усе живе в адресі: вибір можна надіслати рідним, і він не губиться під час входу. */
export function useFamily() {
  const [params, setParams] = useSearchParams();
  const sets = useQuery(familiesOptions);
  const set = sets.data?.find(({ slug }) => slug === params.get('set'));
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';

  const known = set
    ? decodePeople(params.get('people') ?? '').filter(({ role, costumeId }) =>
        costumesFor(set, audienceOfRole(role)).some(({ id }) => id === costumeId),
      )
    : [];
  const people: Person[] = set ? (known.length > 0 ? known.slice(0, MAX_FAMILY) : startingPeople(set)) : [];
  const relatives = people.map((person, index): Relative => {
    const costume = set!.costumes.find(({ id }) => id === person.costumeId)!;
    const size = costume.sizes.find((item) => item === person.size);
    return { ...person, size, costume, label: labelOf(person, index, people) };
  });

  const update = (changes: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  const setPeople = (next: Person[]) => update({ people: encodePeople(next) });

  return {
    sets,
    set,
    from,
    to,
    relatives,
    /** Запит для сервера. Порожньо, поки хтось без розміру. */
    members: relatives.every(({ size }) => size)
      ? relatives.map(({ costumeId, size, choices }): FamilyMember => ({ costumeId, size: size!, choices }))
      : null,
    canAdd: people.length < MAX_FAMILY,
    canRemove: people.length > MIN_FAMILY,
    setDates: (start: string, end: string) => update({ from: start, to: end }),
    setPeople,
    change: (index: number, changes: Partial<Person>) =>
      setPeople(people.map((person, other) => (other === index ? { ...person, ...changes } : person))),
    remove: (index: number) => setPeople(people.filter((_, other) => other !== index)),
    /** Дорослі стоять перед дітьми. Новій людині пропонуємо костюм, якого ще ніхто не взяв. */
    add: (role: 'adult' | 'child') => {
      const missing = (['mom', 'dad'] as const).find((name) => people.every((person) => person.role !== name));
      const next: Role = role === 'adult' ? (missing ?? 'adult') : 'child';
      const options = costumesFor(set!, audienceOfRole(next));
      const costume = options.find(({ id }) => people.every(({ costumeId }) => costumeId !== id)) ?? options[0]!;
      const order: Role[] = ['mom', 'dad', 'adult', 'child'];
      setPeople(
        [...people, { role: next, costumeId: costume.id, size: undefined, choices: [] }].sort(
          (a, b) => order.indexOf(a.role) - order.indexOf(b.role),
        ),
      );
    },
    /** Інша тема з тим самим складом родини, розмірами й датами. */
    linkOf: (other: FamilySet) => {
      const next = new URLSearchParams({ set: other.slug });
      const used = { adult: 0, child: 0 };
      if (people.length > 0) {
        const dressed = people.map((person): Person => {
          const options = costumesFor(other, audienceOfRole(person.role));
          const costume = options[used[audienceOfRole(person.role)]++ % options.length]!;
          return { role: person.role, costumeId: costume.id, size: person.size, choices: [] };
        });
        next.set('people', other.id === set?.id ? encodePeople(people) : encodePeople(dressed));
      }
      if (from && to) {
        next.set('from', from);
        next.set('to', to);
      }
      return `/family?${next}`;
    },
  };
}
export type Family = ReturnType<typeof useFamily>;

/** Розмір лишається, коли новий костюм теж його має. */
export const keepSize = (person: Person, costume: SetCostume): Partial<Person> => ({
  costumeId: costume.id,
  size: costume.sizes.find((size) => size === person.size && audienceOf(size) === costume.audience),
  choices: [],
});
