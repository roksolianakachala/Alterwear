import { useQuery } from '@tanstack/react-query';
import encodeQR from 'qr';
import { Link } from 'react-router';
import { describeItem } from '@/entities/booking/item-text';
import { labelsOptions } from '@/entities/booking/manager-queries';
import { itemUrl } from '@/shared/lib/item-code';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { Button } from '@/shared/ui/button';
import { Loaded } from '@/shared/ui/loaded';
import { Message } from '@/shared/ui/message';
import { SearchBox } from '@/shared/ui/search-box';

const pictureOf = (code: string) => `data:image/svg+xml,${encodeURIComponent(encodeQR(itemUrl(code), 'svg', { ecc: 'medium' }))}`;

/** Аркуш етикеток. Під час друку лишаються самі етикетки, чорні на білому. */
export function ManagerLabelsPage() {
  usePageTitle('Кабінет: етикетки');
  const { params, update } = useUrlState();
  const q = params.get('q') ?? '';
  const query = useQuery(labelsOptions);
  return (
    <>
      <div className="mb-6 print:hidden">
        <Link to="/manager/items" className="text-muted hover:underline">
          ← Склад
        </Link>
        <h1 className="mt-3 text-5xl">Етикетки</h1>
        <p className="mt-3 mb-5 max-w-2xl text-muted">
          Надрукуйте, виріжте й прикріпіть до речей. Під час видачі й повернення менеджер сканує їх камерою.
        </p>
        <div className="flex flex-wrap gap-3">
          <SearchBox
            key={q}
            label="Які етикетки"
            placeholder="Назва чи код"
            value={q}
            onSearch={(value) => update({ q: value })}
          />
          <Button onClick={() => window.print()}>Друкувати</Button>
        </div>
      </div>
      <Loaded query={query}>
        {(items) => {
          const text = q.toLowerCase();
          const shown = items.filter(({ code, name }) => `${code} ${name}`.toLowerCase().includes(text));
          if (shown.length === 0) return <Message title="Таких речей немає" />;
          return (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 print:grid-cols-4 print:gap-0">
              {shown.map((item) => (
                <li
                  key={item.id}
                  className="break-inside-avoid rounded-2xl bg-white p-3 text-center text-black print:rounded-none print:border print:border-dashed print:border-neutral-400"
                >
                  <img src={pictureOf(item.code)} alt={`QR-код речі ${item.code}`} className="mx-auto w-full max-w-36" />
                  <p className="text-lg font-bold not-italic">{item.code}</p>
                  <p className="text-sm font-semibold">{item.name}</p>
                  <p className="text-xs">{describeItem(item).replace(`, ${item.code}`, '')}</p>
                </li>
              ))}
            </ul>
          );
        }}
      </Loaded>
    </>
  );
}
