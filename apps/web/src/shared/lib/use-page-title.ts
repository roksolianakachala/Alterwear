import { useEffect } from 'react';
import { translate } from '@/shared/i18n/translate';

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${translate(title)} | Alterwear` : translate('Alterwear: прокат костюмів');
  }, [title]);
}
