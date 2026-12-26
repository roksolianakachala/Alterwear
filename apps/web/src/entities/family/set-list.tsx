import type { FamilySet } from '@alterwear/shared';
import { Link } from 'react-router';
import { usePictureOf } from '@/entities/costume/models';
import { NoPhoto } from '@/entities/costume/no-photo';
import { startingPeople } from './families';

type Props = { sets: FamilySet[]; selected?: string; linkOf?: (set: FamilySet) => string };

/** Сімейні теми: на картці вся родина одразу. На телефоні їх гортають пальцем. */
export const SetList = ({ sets, selected, linkOf = ({ slug }) => `/family?set=${slug}` }: Props) => (
  <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
    {sets.map((set) => (
      <li key={set.id} className="w-64 shrink-0 snap-center lg:w-auto">
        <Link
          to={linkOf(set)}
          preventScrollReset
          aria-current={set.slug === selected ? 'true' : undefined}
          className="flex h-full flex-col overflow-hidden rounded-3xl border-2 border-line transition hover:border-ink aria-[current=true]:border-accent"
        >
          <Portrait set={set} />
          <span className="flex flex-1 flex-col p-4">
            <span className="font-display text-3xl leading-tight">{set.title}</span>
            <span className="mt-1 text-sm text-muted">{set.description}</span>
          </span>
        </Link>
      </li>
    ))}
  </ul>
);

/** Мама, тато й двоє дітей поруч. */
export function Portrait({ set }: { set: FamilySet }) {
  const pictureOf = usePictureOf();
  return (
    <span className="grid grid-cols-4 bg-ground" aria-hidden="true">
      {startingPeople(set).map(({ costumeId }, index) => {
        const url = set.costumes.find(({ id }) => id === costumeId)?.imageUrl;
        return url ? (
          <img key={index} src={pictureOf(url)} alt="" loading="lazy" className="aspect-2/5 w-full object-cover" />
        ) : (
          <NoPhoto key={index} className="aspect-2/5 w-full" />
        );
      })}
    </span>
  );
}
