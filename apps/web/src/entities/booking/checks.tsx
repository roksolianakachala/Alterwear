import type { Check } from '@alterwear/shared';

/** Перевірки, на яких система побудувала рішення. */
export function Checks({ checks }: { checks: Check[] }) {
  if (checks.length === 0) return null;
  const failed = checks.filter(({ passed }) => !passed).length;
  return (
    <details className="mt-1 text-sm">
      <summary className="flex min-h-8 cursor-pointer items-center text-muted hover:text-ink">
        {failed > 0 ? `Не пройдено перевірок: ${failed} з ${checks.length}` : `Пройдено перевірок: ${checks.length}`}
      </summary>
      <ul className="mt-1 space-y-1">
        {checks.map(({ text, passed }) => (
          <li key={text} className={passed ? 'text-muted' : 'text-accent'}>
            {passed ? '✓' : '✕'} {text}
          </li>
        ))}
      </ul>
    </details>
  );
}
