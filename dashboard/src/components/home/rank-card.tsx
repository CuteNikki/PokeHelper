'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSteps } from '@/components/motion';

/** Levels and how much of the way to the next one is done, in percent, with how long they're shown in milliseconds. */
const STEPS = [
  { level: 26, progress: 46, time: 1400 },
  { level: 26, progress: 68, time: 1400 },
  { level: 26, progress: 87, time: 1400 },
  { level: 26, progress: 100, time: 900 },
  { level: 27, progress: 12, time: 1600 },
  { level: 27, progress: 34, time: 3000 },
];
const DURATIONS = STEPS.map(({ time }) => time);

/** XP needed for the next level, for the numbers under the bar. */
const REQUIRED = 2600;

/** The bot's rank card, with XP coming in until there's a new level. */
export function RankCard() {
  const t = useTranslations('demos.rank');
  const locale = useLocale();
  const { ref, step } = useSteps<HTMLDivElement>(DURATIONS);
  const { level, progress } = STEPS[step];
  const thousands = (value: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value / 1000);

  return (
    <div ref={ref} role='img' aria-label={t('label')} className='rounded-2xl bg-[#31343c] p-5 text-white shadow-xl shadow-primary/10 sm:p-6'>
      <div className='flex items-center gap-4 sm:gap-6'>
        {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
        <img src='/pictures/mira.webp' alt='' className='size-16 sm:size-24' />
        <div className='min-w-0 flex-1'>
          <div className='flex items-start justify-between'>
            <div>
              <p className='text-xl leading-tight font-bold sm:text-2xl'>Mira</p>
              <p className='text-sm text-white/60'>@mira</p>
            </div>
            <div className='text-right'>
              <p className='text-xs text-white/60'>{t('allTime')}</p>
              <p className='text-xl leading-tight font-bold sm:text-2xl'>#3</p>
            </div>
          </div>
          <div className='relative mt-4 h-3 rounded-full bg-black/40'>
            <div
              // A new level starts over at once instead of going backwards
              key={level}
              className='absolute inset-y-0 left-0 rounded-full bg-white transition-[width] duration-1000 ease-out motion-reduce:transition-none'
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className='mt-3 flex justify-between text-sm text-white/60 tabular-nums'>
            <p>
              {t('level')}{' '}
              <span key={level} className='inline-block animate-arrive font-bold text-white motion-reduce:animate-none'>
                {level}
              </span>
            </p>
            <p>
              {thousands((REQUIRED * progress) / 100)}k/{thousands(REQUIRED)}k XP
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
