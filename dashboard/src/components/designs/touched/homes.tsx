import { useTranslations } from 'next-intl';

import { EndScene } from '@/components/designs/touched/end';
import { Features } from '@/components/designs/touched/features';
import { HomeHero, Title } from '@/components/designs/touched/hero';
import { Numbers } from '@/components/designs/touched/numbers';
import { Setup } from '@/components/home/setup';
import { Reveal } from '@/components/motion';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { order } from '@/lib/order';
import { currentSeason } from '@/lib/season';

function SetupSection() {
  const t = useTranslations('home.setup');
  return (
    <div id='setup' className='sky-dusk scroll-mt-14 py-20 sm:py-28'>
      <Reveal className='shell'>
        <Title highlight={t('highlight')}>{t('title')}</Title>
        <div className='mt-12 reveal-item' style={order(1)}>
          <Setup />
        </div>
      </Reveal>
    </div>
  );
}

/** The current home page, tidied up, with the first screen's scenery coming back at the end, where the day is over. */
export async function HorizonHome() {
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
