import { Button } from './button';

type Props = { page: number; pageSize: number; total: number; onChange: (page: number) => void };

export function Pager({ page, pageSize, total, onChange }: Props) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1) return null;
  return (
    <nav aria-label="Сторінки" className="mt-8 flex items-center justify-center gap-4">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Назад
      </Button>
      <span className="text-muted">
        {page} з {last}
      </span>
      <Button variant="secondary" disabled={page >= last} onClick={() => onChange(page + 1)}>
        Далі
      </Button>
    </nav>
  );
}
