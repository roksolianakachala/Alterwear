import { CONTACTS, PICKUP_ADDRESS } from '@alterwear/shared';
import { OpeningHours, PickupMap, routeUrl } from '@/entities/pickup/pickup-point';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { buttonClass } from '@/shared/ui/button';

export function ContactsPage() {
  usePageTitle('Контакти');
  return (
    <div className="mt-6">
      <h1 className="text-5xl sm:text-6xl">Зв’язатися з нами</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        Підкажемо з розміром, датами чи пошиттям. Телефонуйте в години роботи, а на листи відповідаємо протягом дня.
      </p>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <div className="flex flex-wrap gap-3">
            <a href={`tel:${CONTACTS.phone.replace(/[^+\d]/g, '')}`} className={buttonClass()}>
              {CONTACTS.phone}
            </a>
            <a href={`mailto:${CONTACTS.email}`} className={buttonClass('secondary')}>
              {CONTACTS.email}
            </a>
          </div>
          <h2 className="mt-10 text-4xl">Пункт видачі</h2>
          <p className="mt-3 text-lg font-semibold">{PICKUP_ADDRESS}</p>
          <p className="mt-1 text-muted">{CONTACTS.directions}</p>
          <p className="mt-3">Тут ви приміряєте й забираєте костюм, сюди ж його повертаєте.</p>
          <h2 className="mt-10 mb-3 text-4xl">Години роботи</h2>
          <OpeningHours />
        </div>
        <div>
          <PickupMap className="h-80 lg:h-[30rem]" />
          <a
            href={routeUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center font-semibold underline"
          >
            Відкрити карту
          </a>
        </div>
      </div>
    </div>
  );
}
