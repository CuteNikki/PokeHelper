import { getRequestConfig } from 'next-intl/server';
import { cookies, headers } from 'next/headers';

import { isLocale, LOCALE_COOKIE, localeOf } from '@/i18n/locales';

import type messages from './messages/en.json';

/** The language that's asked for, like for the picture of a shared link, or the one someone picked, or else their browser's. */
export default getRequestConfig(async ({ locale: asked }) => {
  const picked = asked ?? (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(picked) ? picked : localeOf((await headers()).get('accept-language'));
  const { default: texts } = (await import(`./messages/${locale}.json`)) as { default: typeof messages };
  return { locale, messages: texts, timeZone: 'UTC' };
});
