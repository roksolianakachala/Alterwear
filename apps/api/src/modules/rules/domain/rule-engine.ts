import type { Check } from '@alterwear/shared';

/**
 * Одне бізнес-правило. check повертає null, якщо все гаразд, або пояснення, чому ні.
 * refuse: дія неможлива. review: можлива, але вирішує працівник.
 */
export type Rule<Facts> = { text: string; onFail: 'refuse' | 'review'; check: (facts: Facts) => string | null };

export type Decision = {
  verdict: 'accept' | 'review' | 'refuse';
  /** Усі перевірки, і вдалі, і ні: з них складається запис у журналі. */
  checks: Check[];
  reasons: string[];
};

/** Перевіряє всі правила, а не лише перше порушене, щоб людина бачила повну картину. */
export function evaluate<Facts>(rules: readonly Rule<Facts>[], facts: Facts): Decision {
  const results = rules.map((rule) => ({ rule, reason: rule.check(facts) }));
  const failed = results.filter(({ reason }) => reason !== null);
  return {
    verdict: failed.length === 0 ? 'accept' : failed.some(({ rule }) => rule.onFail === 'refuse') ? 'refuse' : 'review',
    checks: results.map(({ rule, reason }) => ({ text: reason ?? rule.text, passed: reason === null })),
    reasons: failed.map(({ reason }) => reason!),
  };
}
