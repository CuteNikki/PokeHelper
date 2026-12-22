import { useTranslations } from 'next-intl';

import { GeneralChat } from '@/components/home/chats';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { Button } from '@/components/ui/button';
import { order } from '@/lib/order';

export const BIG = 'h-12 rounded-xl px-6 text-base';
/** Where the guessing game is on the page. */
export const PLAY = 'play';

/** The first screen: what the bot is, and a chat it's in. */
export function HomeHero() {
  const t = useTranslations();
  return (
    <section className='relative isolate -mt-14 flex min-h-svh items-center pt-14'>
      <Landscape />
      <div className='shell grid items-center gap-x-16 gap-y-40 py-16 pb-32 lg:grid-cols-[6fr_5fr] lg:py-10'>
        <div>
          <h1 className='reveal-title font-heading text-5xl leading-[1.02] font-black tracking-tight text-balance sm:text-6xl xl:text-7xl' style={order(0)}>
            {t('home.title')} {t('home.secondLine')}
          </h1>
          <p className='mt-6 max-w-lg reveal-load text-lg text-pretty text-foreground/75 sm:text-xl' style={order(1)}>
            {t('home.subtitle')}
          </p>
          <div className='mt-8 flex reveal-load flex-wrap gap-3' style={order(2)}>
            <Button asChild className={BIG}>
              <a href='/invite'>{t('common.addToDiscord')}</a>
            </Button>
            <Button asChild variant='outline' className={`${BIG} bg-background/60 backdrop-blur-sm`}>
              <a href={`#${PLAY}`}>{t('home.play')}</a>
            </Button>
          </div>
        </div>
        <div className='relative reveal-load lg:mt-28' style={order(3)}>
          <PeekingMascot className='absolute right-8 bottom-full w-36 sm:right-14' />
          <GeneralChat />
        </div>
      </div>
    </section>
  );
}

/** A section's title, with its second sentence or half on a line of its own. */
export function Title({ children, secondLine, className }: { children: React.ReactNode; secondLine: string; className?: string }) {
  return (
    <h2 className={`reveal-item font-heading text-4xl leading-[1.1] font-black tracking-tight text-balance sm:text-5xl ${className ?? ''}`}>
      {children} <span className='block'>{secondLine}</span>
    </h2>
  );
}
