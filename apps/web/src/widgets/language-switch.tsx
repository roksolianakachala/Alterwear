import { language, setLanguage } from '@/shared/i18n/language';

export function LanguageSwitch({ className }: { className: string }) {
  const [next, name, short] = language === 'uk' ? (['en', 'English', 'EN'] as const) : (['uk', 'Українська', 'УКР'] as const);
  return (
    <button type="button" lang={next} title={name} onClick={() => setLanguage(next)} className={className}>
      <span aria-hidden="true" className="hidden lg:inline">
        {short}
      </span>
      <span className="lg:sr-only">{name}</span>
    </button>
  );
}
