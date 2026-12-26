import type { Match } from '@alterwear/shared';
import { Link } from 'react-router';
import { PriceSummary } from '@/features/booking/price-summary';
import { usePictureOf } from '@/entities/costume/models';
import { Button } from '@/shared/ui/button';

type Props = { match: Match; action: string; isDisabled: boolean; error?: string; onBook: () => void };

export function MatchCard({ match, action, isDisabled, error, onBook }: Props) {
  const pictureOf = usePictureOf();
  const { costume, items, price, reasons, warnings } = match;
  return (
    <article className="grid gap-6 panel p-5 sm:grid-cols-[11rem_1fr] sm:p-7">
      {costume.imageUrl && (
        <img src={pictureOf(costume.imageUrl)} alt="" className="stage aspect-5/6 object-cover w-32 rounded-2xl sm:w-full" />
      )}
      <div className="min-w-0">
        <h2 className="text-3xl">
          <Link to={`/costumes/${costume.id}`} className="hover:underline">
            {costume.title}
          </Link>
        </h2>

        <ul aria-label="Чому цей образ" className="mt-3 space-y-1">
          {reasons.map((reason) => (
            <li key={reason} className="flex gap-2.5">
              <span aria-hidden="true" className="font-bold text-good">
                ✓
              </span>
              {reason}
            </li>
          ))}
          {warnings.map((warning) => (
            <li key={warning} className="flex gap-2.5">
              <span className="font-bold text-accent">
                <span aria-hidden="true">!</span>
                <span className="sr-only">Зверніть увагу:</span>
              </span>
              {warning}
            </li>
          ))}
        </ul>

        <ul aria-label="Речі комплекту" className="mt-4 divide-y divide-line border-y border-line">
          {items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 py-2.5">
              <span className="font-semibold">{item.name}</span>
              <span className="text-right text-muted">
                {item.color}
                {item.size !== 'ONE' && `, розмір ${item.size}`}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4">
          <PriceSummary price={price} />
        </div>
        {error && (
          <p role="alert" className="mt-3 text-accent">
            {error}
          </p>
        )}
        <Button className="mt-5 w-full" disabled={isDisabled} onClick={onBook}>
          {action}
        </Button>
      </div>
    </article>
  );
}
