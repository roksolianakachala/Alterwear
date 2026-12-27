import {
  AUDIENCES,
  mixPartsSchema,
  ONE_SIZE,
  slotClash,
  type Audience,
  type MixPart,
  type Slot,
  type Wardrobe,
  type WardrobeItem,
} from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { decodeMix, encodeMix, wardrobeOptions } from '@/entities/look/looks';

/** Вибрана річ разом з усім, що про неї відомо. */
export type Chosen = { part: MixPart; item: WardrobeItem; dailyPrice: number; deposit: number };

const optionOf = (item: WardrobeItem, { color, size }: Pick<MixPart, 'color' | 'size'>) =>
  item.options.find((option) => option.color === color && option.size === size);

/** Найкращий варіант речі: бажаний колір і розмір, а якщо таких немає, то найближчий до них. */
export function fit(item: WardrobeItem, wish: { color?: string; size?: string }): MixPart {
  const score = ({ color, size }: WardrobeItem['options'][number]) =>
    (size === wish.size || size === ONE_SIZE ? 2 : 0) + (color === wish.color ? 1 : 0);
  const best = item.options.reduce((first, second) => (score(second) > score(first) ? second : first));
  return { componentId: item.componentId, color: best.color, size: best.size };
}

/** Власний образ із речей різних костюмів. Весь вибір живе в адресі: його можна надіслати, і він не губиться під час входу. */
export function useMix() {
  const [params, setParams] = useSearchParams();
  const audience = AUDIENCES.find((item) => item === params.get('for'));
  const wardrobe = useQuery({ ...wardrobeOptions(audience ?? 'adult'), enabled: audience !== undefined });
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const name = params.get('name') ?? '';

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

  const wanted = decodeMix(params.get('parts') ?? '');
  const chosen = wanted.flatMap((part): Chosen[] => {
    const item = wardrobe.data?.find(({ componentId }) => componentId === part.componentId);
    // Корона й плащ розміру не мають, тому підходять до будь-якого.
    const option = item && (optionOf(item, part) ?? optionOf(item, { color: part.color, size: ONE_SIZE }));
    return item && option
      ? [{ part: { ...part, size: option.size }, item, dailyPrice: option.dailyPrice, deposit: option.deposit }]
      : [];
  });
  const parts = chosen.map(({ part }) => part);
  const size = chosen.find(({ part }) => part.size !== ONE_SIZE)?.part.size;
  const setParts = (next: MixPart[], changes: Record<string, string> = {}) => update({ parts: encodeMix(next), ...changes });

  return {
    audience,
    wardrobe,
    from,
    to,
    name,
    chosen,
    parts,
    isReady: mixPartsSchema.safeParse(parts).success,
    /** Скільки речей з адреси вже немає в прокаті. */
    missing: wardrobe.data ? wanted.length - chosen.length : 0,
    update,
    setParts,
    setAudience: (next: Audience) => update({ for: next, parts: '', name: '' }),
    /** Бере річ і знімає ті, з якими її не вдягнути. */
    take: (item: WardrobeItem) =>
      setParts([...chosen.filter((other) => !slotClash(item, other.item)).map(({ part }) => part), fit(item, { size })]),
    drop: (componentId: number) => setParts(parts.filter((part) => part.componentId !== componentId)),
    change: (part: MixPart) => setParts(parts.map((other) => (other.componentId === part.componentId ? part : other))),
    /** Починає з усіх обов'язкових речей готового костюма. */
    startFrom: (costumeId: number) => {
      const own = (wardrobe.data ?? []).filter((item) =>
        item.costumes.some(({ id, isRequired }) => id === costumeId && isRequired),
      );
      setParts(own.map((item) => fit(item, { size })));
    },
  };
}
export type Mix = ReturnType<typeof useMix>;

/** Готові костюми, з речей яких складено гардероб. */
export function costumesOf(wardrobe: Wardrobe) {
  const known = new Map(wardrobe.flatMap(({ costumes }) => costumes.map((costume) => [costume.id, costume] as const)));
  return [...known.values()].sort((a, b) => a.id - b.id);
}

/** Що доведеться зняти, щоб узяти цю річ. */
export const replacedBy = (item: { name: string; slot: Slot }, chosen: Chosen[]) =>
  chosen.filter((other) => other.item.name !== item.name && slotClash(item, other.item)).map((other) => other.item);
