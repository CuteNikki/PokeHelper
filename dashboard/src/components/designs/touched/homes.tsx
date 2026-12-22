import { useTranslations } from 'next-intl';

import { EndCard, EndScene } from '@/components/designs/touched/end';
import { Features } from '@/components/designs/touched/features';
import { HomeHero, Title } from '@/components/designs/touched/hero';
import { Numbers } from '@/components/designs/touched/numbers';
import { Setup } from '@/components/home/setup';
import { Reveal } from '@/components/motion';
import { DiscordFonts } from '@/components/site/discord-fonts';
import { order } from '@/lib/order';
import { currentSeason } from '@/lib/season';

/** The current home page with touch-ups, in three strengths. They share their parts and differ in color and scenery. */

function SetupSection({ className }: { className: string }) {
  const t = useTranslations('home.setup');
  return (
    <div id='setup' className={`scroll-mt-14 py-20 sm:py-28 ${className}`}>
      <Reveal className='shell'>
        <Title highlight={t('highlight')}>{t('title')}</Title>
        <div className='mt-12 reveal-item' style={order(1)}>
          <Setup />
        </div>
      </Reveal>
    </div>
  );
}

/** The same page, tidied up. */
export function PolishedHome() {
  return (
    <>
      <DiscordFonts />
      <HomeHero />
      <Numbers />
      <Features look='soft' />
      <SetupSection className='bg-linear-to-b from-transparent via-primary/5 to-transparent dark:via-ring/7' />
      <EndCard />
    </>
  );
}

/** The tidied up page, with the first screen's scenery coming back at the end, where the day is over. */
export async function HorizonHome() {
  const season = await currentSeason();
  return (
    <>
      <DiscordFonts />
      <HomeHero />
      <Numbers />
      <Features look='soft' />
      <SetupSection className='sky-dusk' />
      <EndScene season={season} />
    </>
  );
}

/** Every feature in its own color. */
export function ColorfulHome() {
  return (
    <>
      <DiscordFonts />
      <HomeHero />
      <Numbers />
      <Features look='colors' />
      <SetupSection className='' />
      <EndCard />
    </>
  );
}
