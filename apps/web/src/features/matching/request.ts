import { matchingRequestSchema, rentalDays, type Audience, type MatchingRequest, type Measurements } from '@alterwear/shared';

type Chosen = {
  params: URLSearchParams;
  audience: Audience | undefined;
  /** Мірки, якщо розмір не вибрано. */
  measurements: Measurements | null;
};

/** Чого бракує для підбору. Порядок той самий, що й у фільтрах. */
export type Missing = 'audience' | 'dates' | 'fit';

/** Бюджет на весь строк. Якщо його не вказали, рахуємо з межі ціни за добу, яку вибрали в каталозі. */
export function budgetOf(params: URLSearchParams): number | undefined {
  const [budget, maxPrice, from, to] = ['budget', 'maxPrice', 'from', 'to'].map((key) => params.get(key));
  if (budget) return Number(budget);
  return maxPrice && from && to ? Number(maxPrice) * rentalDays(from, to) : undefined;
}

/** Складає запит на підбір із тих самих фільтрів, що й каталог. */
export function matchingOf({ params, audience, measurements }: Chosen): {
  request: MatchingRequest | null;
  missing: Missing[];
  error: string | null;
  budgetError: string | undefined;
} {
  const text = (key: string) => params.get(key) || undefined;
  const missing: Missing[] = [];
  if (!audience) missing.push('audience');
  if (!text('from') || !text('to')) missing.push('dates');
  if (!text('size') && !measurements) missing.push('fit');

  const parsed = matchingRequestSchema.safeParse({
    audience,
    from: text('from'),
    to: text('to'),
    ...(text('size') ? { size: text('size') } : measurements && { measurements }),
    theme: text('theme'),
    shade: text('shade'),
    budget: budgetOf(params),
    strictBudget: params.get('strict') !== 'no',
    withExtras: params.get('extras') !== 'no',
  });
  const issues = parsed.error?.issues ?? [];
  const isReady = parsed.success && missing.length === 0;
  return {
    request: isReady ? parsed.data : null,
    missing,
    error: missing.length === 0 ? (issues[0]?.message ?? null) : null,
    budgetError: issues.find(({ path }) => path[0] === 'budget')?.message,
  };
}
