import type { Locale as SiteLocale } from '@/i18n/locales';

import type messages from './messages/en.json';

// English has every text, so a key it doesn't have is a mistake
declare module 'next-intl' {
  interface AppConfig {
    Locale: SiteLocale;
    Messages: typeof messages;
  }
}
