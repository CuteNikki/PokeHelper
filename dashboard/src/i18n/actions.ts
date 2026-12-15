'use server';

import { cookies } from 'next/headers';

import { isLocale, type Locale, LOCALE_COOKIE } from '@/i18n/locales';

const YEAR = 365 * 24 * 60 * 60;

/** Keep the language someone picked. Setting a cookie in an action also shows the page again, in that language. */
export async function setLocale(locale: Locale) {
  if (isLocale(locale)) (await cookies()).set(LOCALE_COOKIE, locale, { maxAge: YEAR, sameSite: 'lax' });
}
