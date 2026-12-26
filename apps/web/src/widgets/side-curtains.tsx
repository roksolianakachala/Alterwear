import type { CSSProperties } from 'react';

const FOLDS = [0, 1, 2, 3, 4];

/** Театральні штори в порожніх полях обабіч сторінки. Хвиля біжить від складки до складки. */
export const SideCurtains = () =>
  (['left', 'right'] as const).map((side) => (
    <div key={side} aria-hidden="true" data-side={side} className="drape">
      {FOLDS.map((fold) => (
        <span key={fold} style={{ '--fold': fold } as CSSProperties} />
      ))}
    </div>
  ));
