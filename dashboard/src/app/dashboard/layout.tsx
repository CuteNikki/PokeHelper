import { NextIntlClientProvider } from 'next-intl';

/** The dashboard's pages use nearly all texts in the browser, so they get every one, unlike the other pages, see i18n/site-texts.ts. */
export default function DashboardLayout({ children }: LayoutProps<'/dashboard'>) {
  return <NextIntlClientProvider>{children}</NextIntlClientProvider>;
}
