import { AUDIENCES, type Audience } from '@alterwear/shared';
import { useId, type ReactNode } from 'react';

type Props = {
  value: Audience | undefined;
  onChange: (audience: Audience) => void;
  legend?: string;
  labels?: Record<Audience, string>;
  className?: string;
  /** Третя кнопка в тому самому ряду. */
  children?: ReactNode;
};

/** Перший крок усюди, де далі вибирають розмір: від відповіді залежить розмірна сітка. */
export function AudienceChoice({
  value,
  onChange,
  legend = 'Для кого костюм',
  labels = { adult: 'Для дорослого', child: 'Для дитини' },
  className = '',
  children,
}: Props) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={className}>
      <p id={id} className="mb-2 font-semibold">
        {legend}
      </p>
      <div className={`grid max-w-md gap-2 ${children ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {AUDIENCES.map((audience) => (
          <button
            key={audience}
            type="button"
            aria-pressed={value === audience}
            onClick={() => value !== audience && onChange(audience)}
            className={`chip min-h-12 ${children ? 'px-1 text-sm' : 'px-3'}`}
          >
            {labels[audience]}
          </button>
        ))}
        {children}
      </div>
    </div>
  );
}
