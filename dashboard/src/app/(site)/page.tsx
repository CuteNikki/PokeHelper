import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';

import { EndScene } from '@/components/home/end';
import { Features } from '@/components/home/features';
import { HomeHero, Title } from '@/components/home/hero';
import { Numbers } from '@/components/home/numbers';
import { Setup } from '@/components/home/setup';
import { Reveal } from '@/components/motion';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { order } from '@/lib/order';
import { pageMetadata } from '@/lib/metadata';
import { currentSeason } from '@/lib/season';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta');
  return pageMetadata({ description: t('description'), path: '/' });
}

function SetupSection() {
  const t = useTranslations('home.setup');
  return (
    <div id='setup' className='scroll-mt-14 py-20 sky-dusk sm:py-28'>
      <Reveal className='shell'>
        <Title secondLine={t('secondLine')}>{t('title')}</Title>
        <div className='mt-12 reveal-item' style={order(1)}>
          <Setup />
        </div>
      </Reveal>
    </div>
  );
}

/** From day to night: the first screen's scenery comes back at the end, where the day is over. */
export default async function Page() {
  const season = await currentSeason();
  return (
    <>
      <DiscordFonts />
      <HomeHero />
      <Numbers />
      <Features />
      <SetupSection />
      <EndScene season={season} />
    </>
  );
}
