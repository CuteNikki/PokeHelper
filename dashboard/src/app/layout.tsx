import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';
import { Geist, Geist_Mono, Noto_Sans, Nunito } from 'next/font/google';

import { Providers } from '@/components/providers';
import { SkipLink } from '@/components/skip-link';
import { siteTexts } from '@/i18n/site-texts';
import { SITE_NAME, siteUrl } from '@/lib/metadata';
import { currentSeason } from '@/lib/season';

import './globals.css';
import './discord.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
// The font of the bot's name on its banner, for titles
const nunito = Nunito({ variable: '--font-nunito', subsets: ['latin'] });
// Few pages show these two, so they only load where they're used
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'], preload: false });
// What Discord's messages are in where its own font isn't there, see lib/discord-fonts.ts
const notoSans = Noto_Sans({ variable: '--font-noto-sans', subsets: ['latin'], preload: false });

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
  const season = await currentSeason();
  return (
    <html
      lang={await getLocale()}
      className={`${geistSans.variable} ${geistMono.variable} ${nunito.variable} ${notoSans.variable}`}
      data-scroll-behavior='smooth'
      // The scene's colors for the season, in globals.css
      data-season={season}
      suppressHydrationWarning
    >
      <body className='font-sans antialiased'>
        <NextIntlClientProvider messages={siteTexts(await getMessages())}>
          <SkipLink />
          <Providers season={season}>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
