import type { AutomationDecision } from '@alterwear/shared';
import { Link } from 'react-router';
import { formatDateTime } from '@/shared/lib/format';
import { Checks } from './checks';

/** Рішення системи та працівників: коли, хто й чому. */
export function DecisionList({ items }: { items: AutomationDecision[] }) {
  return (
    <ol className="divide-y divide-line rounded-3xl bg-surface px-5">
      {items.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className="grid gap-x-6 py-3 sm:grid-cols-[9rem_12rem_1fr]">
          <time dateTime={entry.at} className="text-muted">
            {formatDateTime(entry.at)}
          </time>
          <span className={`truncate font-semibold ${entry.actor ? '' : 'text-emerald-400'}`}>{entry.actor ?? 'Система'}</span>
          <div>
            {entry.link ? (
              <Link to={entry.link} className="hover:underline">
                {entry.text}
              </Link>
            ) : (
              entry.text
            )}
            <Checks checks={entry.details} />
          </div>
        </li>
      ))}
    </ol>
  );
}
