import { ROLES, type AdminUser, type Role } from '@alterwear/shared';
import { useQuery } from '@tanstack/react-query';
import { useAdminChange, usersOptions } from '@/entities/admin/admin-queries';
import { useSession } from '@/entities/session/session';
import { plural } from '@/shared/lib/format';
import { translate } from '@/shared/i18n/translate';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { useUrlState } from '@/shared/lib/use-url-state';
import { inputClass } from '@/shared/ui/field';
import { Loaded } from '@/shared/ui/loaded';
import { Message } from '@/shared/ui/message';
import { Pager } from '@/shared/ui/pager';
import { SearchBox } from '@/shared/ui/search-box';

const roleLabels: Record<Role, string> = { client: 'Клієнт', manager: 'Менеджер', admin: 'Адміністратор' };

export function AdminUsersPage() {
  usePageTitle('Адмін: користувачі');
  const { params, update } = useUrlState();
  const q = params.get('q') ?? '';
  const query = useQuery(usersOptions(params.toString()));
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-5xl">Користувачі</h1>
        <SearchBox
          key={q}
          label="Пошук користувача"
          placeholder="Ім’я, пошта чи телефон"
          value={q}
          onSearch={(value) => update({ q: value })}
        />
      </div>
      <Loaded query={query}>
        {(data) =>
          data.items.length === 0 ? (
            <Message title="Нікого не знайдено" />
          ) : (
            <>
              <ul className="divide-y divide-line rounded-3xl bg-surface px-5">
                {data.items.map((user) => (
                  <UserRow key={user.id} user={user} />
                ))}
              </ul>
              <Pager {...data} onChange={(page) => update({ page: String(page) })} />
            </>
          )
        }
      </Loaded>
    </>
  );
}

function UserRow({ user }: { user: AdminUser }) {
  const { userId } = useSession();
  const change = useAdminChange();
  const isMe = user.id === userId;
  return (
    <li className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[1fr_14rem] sm:items-center">
      <div className="min-w-0">
        <p className="font-semibold">{user.fullName ?? 'Без імені'}</p>
        <p className="break-words text-muted">{[user.email, user.phone].filter(Boolean).join(', ')}</p>
        <p className="text-sm text-muted">{plural(user.bookings, 'бронь', 'броні', 'броней')}</p>
      </div>
      <div>
        <select
          aria-label={`Роль: ${user.fullName ?? user.email}`}
          className={inputClass}
          disabled={isMe || change.isPending}
          value={user.role}
          onChange={(event) => {
            const role = event.target.value as Role;
            const question = `${user.email}: зробити роль «${roleLabels[role].toLowerCase()}»?`;
            if (window.confirm(translate(question)))
              change.mutate({ path: `/users/${user.id}`, method: 'PATCH', body: { role } });
          }}
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {roleLabels[role]}
            </option>
          ))}
        </select>
        {isMe && <p className="mt-1 text-sm text-muted">Це ви</p>}
        {change.isError && <p className="mt-1 text-sm text-accent">{change.error.message}</p>}
      </div>
    </li>
  );
}
