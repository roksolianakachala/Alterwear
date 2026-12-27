/**
 * Контакти прокату й пункт видачі. Усе вигадане: номер із нулів не належить нікому,
 * а домен .example зарезервовано для прикладів. Щоб змінити адресу, досить цього файлу.
 */
export const CONTACTS = {
  phone: '+38 (032) 000-00-00',
  email: 'hello@alterwear.example',
  city: 'Львів',
  address: 'площа Ринок, 50',
  directions: 'Історичний центр, вхід з боку Ратуші. Найближча зупинка трамвая: «Площа Ринок».',
  /** Точка на карті. */
  latitude: 49.8419,
  longitude: 24.0315,
  hours: [
    { days: 'Понеділок – п’ятниця', time: '10:00–20:00' },
    { days: 'Субота', time: '10:00–18:00' },
    { days: 'Неділя', time: '11:00–16:00' },
  ],
} as const;

export const PICKUP_ADDRESS = `${CONTACTS.city}, ${CONTACTS.address}`;
