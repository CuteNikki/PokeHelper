import type { Metadata } from 'next';
import { Geist, Geist_Mono, Nunito } from 'next/font/google';

import { Providers } from '@/components/providers';

import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
// The font of the bot's name on its banner, for titles
const nunito = Nunito({ variable: '--font-nunito', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'Poke Helper', template: '%s - Poke Helper' },
  description: 'The games and tools a Pokémon community needs, in one Discord bot.',
  icons: '/poke-helper.png',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='en' className={`${geistSans.variable} ${geistMono.variable} ${nunito.variable}`} suppressHydrationWarning>
      <body className='font-sans antialiased'>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
