import type { FamilySet } from '@alterwear/shared';
import { Link } from 'react-router';
import { formatPrice } from '@/shared/lib/format';
import { startingPeople } from './families';
import { Portrait } from './set-list';

/** Сімейна тема в каталозі. Ціна для складу, з якого починається вибір. */
export function FamilyCard({ set }: { set: FamilySet }) {
  const price = startingPeople(set).reduce(
    (sum, { costumeId }) => sum + set.costumes.find(({ id }) => id === costumeId)!.dailyPrice,
    0,
  );
  return (
    <article className="tilt-area group relative">
      <div className="tilt relative">
        <div className="panel overflow-hidden">
          <Portrait set={set} />
        </div>
        <p className="tag absolute -bottom-3 left-3 text-sm group-hover:animate-[swing_0.9s_ease-in-out] motion-reduce:animate-none sm:text-base">
          <span className="font-bold">{formatPrice(price)}</span> за добу
        </p>
      </div>
      <h3 className="mt-5 font-display text-4xl leading-[1.05]">
        <Link to={`/family?set=${set.slug}`} className="after:absolute after:inset-0 after:rounded-3xl">
          {set.title}
        </Link>
      </h3>
      <p className="mt-1">{set.description}</p>
      <p className="mt-0.5 text-sm text-muted">Ціна за чотирьох: мама, тато й двоє дітей. Склад можна змінити.</p>
    </article>
  );
}
