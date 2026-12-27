import {
  audienceOf,
  lookRequestSchema,
  SIZES,
  type Audience,
  type CostumeDetails,
  type LookChoice,
  type PartChoice,
} from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { decodeChoices, encodeChoices, lookOptions } from '@/entities/look/looks';

/**
 * Вибраний на сторінці костюма комплект. Модель, календар, ціна й бронь читають його звідси,
 * тому бронюється саме те, що видно. Вибір живе в адресі й не губиться під час входу.
 */
export function useCostumeLook(costume: CostumeDetails | undefined, audience: Audience | undefined) {
  const [params, setParams] = useSearchParams();
  // Розмір з іншої сітки не підходить: спершу вік, тоді розмір.
  const size = audience && SIZES.find((item) => item === params.get('size') && audienceOf(item) === audience);
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const choices = decodeChoices(params.get('parts') ?? '').filter(({ componentId, color }) =>
    costume?.components.some(({ id, colors }) => id === componentId && colors.includes(color)),
  );

  const parsed = lookRequestSchema.safeParse({
    costumeId: costume?.id,
    size,
    from: from || undefined,
    to: to || undefined,
    choices,
  });
  const request = parsed.success ? parsed.data : null;
  const composed = useQuery(lookOptions(request));
  const look = request ? composed.data?.look : undefined;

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

  /** Колір, якого гість не вибирав, підбирає сервер: такий, що вільний і пасує до решти. */
  const colorOf = (componentId: number): string | undefined => {
    const isSame = (choice: PartChoice) => choice.componentId === componentId;
    const chosen = choices.find(isSame)?.color;
    const isRequired = costume?.components.some(({ id, required }) => id === componentId && required);
    return chosen ?? (isRequired ? look?.choices.find(isSame)?.color : undefined);
  };
  const setChoices = (next: LookChoice[]) => update({ parts: encodeChoices(next) });
  const setColor = (componentId: number, color: string | undefined) =>
    setChoices([...choices.filter((choice) => choice.componentId !== componentId), ...(color ? [{ componentId, color }] : [])]);

  return { size, from, to, choices, request, composed, update, colorOf, setColor };
}

export type CostumeLook = ReturnType<typeof useCostumeLook>;
