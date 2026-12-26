import { CONTACTS, PICKUP_ADDRESS } from '@alterwear/shared';
import { Link } from 'react-router';

const { latitude, longitude, hours } = CONTACTS;
/** Скільки градусів довкола точки видно на карті. */
const SPAN = { longitude: 0.006, latitude: 0.0028 };
const mapUrl = `https://www.openstreetmap.org/export/embed.html?${new URLSearchParams({
  bbox: [longitude - SPAN.longitude, latitude - SPAN.latitude, longitude + SPAN.longitude, latitude + SPAN.latitude].join(),
  layer: 'mapnik',
  marker: `${latitude},${longitude}`,
})}`;
export const routeUrl = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;

export function OpeningHours() {
  return (
    <dl className="grid max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1">
      {hours.map(({ days, time }) => (
        <div key={days} className="contents">
          <dt>{days}</dt>
          <dd className="font-semibold whitespace-nowrap">{time}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PickupMap({ className = '' }: { className?: string }) {
  return (
    <iframe
      src={mapUrl}
      title={`Карта: ${PICKUP_ADDRESS}`}
      loading="lazy"
      referrerPolicy="strict-origin-when-cross-origin"
      className={`w-full rounded-3xl border border-line bg-surface ${className}`}
    />
  );
}

/** Де забрати й куди повернути костюм. */
export function PickupPoint({ className = '' }: { className?: string }) {
  return (
    <section className={`rounded-3xl bg-surface p-5 sm:p-7 ${className}`}>
      <h2 className="font-sans text-xl font-bold">Де забрати й повернути костюм</h2>
      <p className="mt-3 text-lg font-semibold">{PICKUP_ADDRESS}</p>
      <p className="mt-1 mb-4 text-muted">{CONTACTS.directions}</p>
      <OpeningHours />
      <PickupMap className="mt-5 h-56" />
      <p className="mt-3 flex flex-wrap gap-x-6">
        <a href={routeUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold underline">
          Відкрити карту
        </a>
        <Link to="/contacts" className="inline-flex min-h-11 items-center font-semibold underline">
          Зв’язатися з нами
        </Link>
      </p>
    </section>
  );
}
