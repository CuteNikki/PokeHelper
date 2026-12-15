import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';
import { Geist, Geist_Mono, Noto_Sans, Nunito } from 'next/font/google';

import { Providers } from '@/components/providers';
import { SITE_NAME, siteUrl } from '@/lib/metadata';

import './globals.css';
import './discord.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
// The font of the bot's name on its banner, for titles
const nunito = Nunito({ variable: '--font-nunito', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
// Discord's own font isn't free to use, so its messages are in the one Discord falls back to
const notoSans = Noto_Sans({ variable: '--font-noto-sans', subsets: ['latin'] });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta');
  // The icons and the picture for shared links are files in this folder, which Next adds by itself
  return {
    metadataBase: siteUrl(),
    applicationName: SITE_NAME,
    title: { default: SITE_NAME, template: `%s - ${SITE_NAME}` },
    description: t('description'),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang={await getLocale()}
      className={`${geistSans.variable} ${geistMono.variable} ${nunito.variable} ${notoSans.variable}`}
      data-scroll-behavior='smooth'
      suppressHydrationWarning
    >
      <body className='font-sans antialiased'>
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
