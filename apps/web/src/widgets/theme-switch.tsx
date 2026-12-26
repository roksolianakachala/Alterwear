import { setTheme, useTheme } from '@/shared/lib/theme';

export function ThemeSwitch({ className }: { className: string }) {
  const isDark = useTheme() === 'dark';
  const label = isDark ? 'Світла тема' : 'Темна тема';
  return (
    <button type="button" title={label} onClick={() => setTheme(isDark ? 'light' : 'dark')} className={className}>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-6 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {isDark ? (
          <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400" />
        ) : (
          <path d="M20 14.500A8.200 8.200 0 0 1 9.500 4a8.200 8.200 0 1 0 10.500 10.500Z" />
        )}
      </svg>
      <span className="lg:sr-only">{label}</span>
    </button>
  );
}
