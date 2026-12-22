import { useTranslations } from 'next-intl';

import { BIG } from '@/components/designs/touched/hero';
import { Reveal } from '@/components/motion';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { Button } from '@/components/ui/button';
import type { ThemeName } from 'bot/api';

const WHITE = 'bg-white text-[#2c3aa5] hover:bg-white/90';
const TITLE = 'font-heading text-4xl leading-[1.1] font-black tracking-tight text-balance sm:text-5xl';

/** The last card, in the bot's blue. */
export function EndCard() {
  const t = useTranslations();
  return (
    <Reveal className='shell py-20 sm:py-28'>
      {/* Clipped, not hidden: a hidden overflow can be scrolled, and the mascot's lower part, cut off below its edge, would be scrolled into view */}
      <div className='relative reveal-item overflow-clip rounded-3xl bg-linear-to-br from-[#2c3aa5] to-[#4f74e8] px-6 pt-12 pb-40 text-white sm:p-16 sm:pb-16'>
        <h2 className={`max-w-xl ${TITLE}`}>{t('home.end.title')}</h2>
        <p className='mt-4 mb-8 max-w-md text-lg text-white/85'>{t('home.end.text')}</p>
        <Button asChild className={`${BIG} ${WHITE}`}>
          <a href='/invite'>{t('common.addToDiscord')}</a>
        </Button>
        <PeekingMascot className='absolute right-1/2 bottom-0 translate-x-1/2 sm:right-16 sm:translate-x-0 lg:right-28' />
      </div>
    </Reveal>
  );
}

/** The end of the day: the sky gets dark, or light again in the dark theme, over the same hills as on the first screen. The footer is their ground. */
export function EndScene({ season }: { season: ThemeName }) {
  const t = useTranslations();
  return (
    <section className='sky-end relative isolate overflow-clip'>
      {/* The night's hills and stars in both themes, with the sky behind them showing through */}
      <div className='dark contents' data-season={season}>
        <div className='contents [--background:transparent] [--dawn:transparent]'>
          <Landscape banner />
        </div>
      </div>
      <Reveal className='relative shell flex flex-col items-center pt-72 text-center text-white sm:pt-96'>
        <h2 className={`reveal-item ${TITLE} sm:text-6xl`}>{t('home.end.title')}</h2>
        <p className='mt-4 mb-8 max-w-md reveal-item text-lg text-white/85'>{t('home.end.text')}</p>
        <Button asChild className={`reveal-item ${BIG} ${WHITE}`}>
          <a href='/invite'>{t('common.addToDiscord')}</a>
        </Button>
        <PeekingMascot className='mt-20 mb-12 w-44 sm:mb-15 sm:w-52' />
      </Reveal>
      {/* In front of the mascot, in the footer's color */}
      <svg viewBox='0 0 1440 120' preserveAspectRatio='none' aria-hidden className='dark absolute inset-x-0 -bottom-px h-16 w-full fill-background sm:h-20'>
        <path d='M0 80C240 60 480 20 720 20S1220 70 1440 50V120H0Z' />
      </svg>
    </section>
  );
}
