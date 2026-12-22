'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';

import { Box, BoxTitle, DiscordMessage, RICH } from '@/components/home/discord';
import { useSteps } from '@/components/motion';
import { guideOf } from '@/lib/docs';

const STEPS = ['add', 'turnOn', 'change'] as const;

const SERVERS = ['Pallet Town', 'Cerulean Gym', 'Raid Night'];
const FEATURES = (['welcome', 'leveling', 'counting', 'birthdays'] as const).map(guideOf);
/** What's on the window: which step, and how far it got in it. */
const framesFor = (title: string) => [
  { scene: 0, at: 0, time: 1200 },
  { scene: 0, at: 1, time: 1800 },
  { scene: 0, at: 2, time: 1400 },
  ...[1200, 600, 600, 600, 2200].map((time, at) => ({ scene: 1, at, time })),
  ...Array.from({ length: title.length + 1 }, (_, at) => ({ scene: 2, at, time: at === 0 ? 1000 : at === title.length ? 5000 : 80 })),
];

function Scene({ shown, children }: { shown: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 content-center transition [grid-area:1/1] motion-reduce:transition-none', // The one before is gone by the time the next comes in
        shown ? 'delay-200 duration-500' : 'translate-y-3 opacity-0 duration-200',
      )}
    >
      {children}
    </div>
  );
}

/** The three steps of setting the bot up, next to a window that goes through them. Clicking a step goes to it. */
export function Setup() {
  const t = useTranslations();
  const title = t('home.setup.greeting');
  const frames = framesFor(title);
  const { ref, step, setStep } = useSteps<HTMLDivElement>(frames.map(({ time }) => time));
  // A title in another language may be shorter
  const { scene, at } = frames[Math.min(step, frames.length - 1)];
  // Steps that are over keep how they ended, as they fade out
  const atOf = (wanted: number, end: number) => (scene === wanted ? at : scene > wanted ? end : 0);
  const added = atOf(0, 2);
  const on = atOf(1, FEATURES.length);
  const typed = title.slice(0, atOf(2, title.length));

  return (
    <div ref={ref} className='grid items-center gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16'>
      <ol className='grid gap-2'>
        {STEPS.map((name, index) => (
          <li key={name}>
            <button
              type='button'
              aria-current={index === scene ? 'step' : undefined}
              onClick={() => setStep(frames.findIndex((frame) => frame.scene === index))}
              className='group flex w-full gap-4 rounded-2xl p-4 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-muted'
            >
              <span className='grid size-9 shrink-0 place-items-center rounded-full border font-heading font-extrabold transition-colors group-aria-[current]:border-primary group-aria-[current]:bg-primary group-aria-[current]:text-primary-foreground'>
                {index + 1}
              </span>
              <span>
                <span className='block font-heading text-xl font-extrabold'>{t(`home.setup.${name}.title`)}</span>
                <span className='mt-1 block text-pretty text-muted-foreground'>{t(`home.setup.${name}.text`)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div aria-hidden className='overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-primary/10 dark:shadow-black/40'>
        <div className='flex h-10 items-center gap-1.5 border-b px-4'>
          {STEPS.map((name) => (
            <span key={name} className='size-2.5 rounded-full bg-muted-foreground/25' />
          ))}
        </div>
        <div className='grid min-h-112 grid-cols-1 p-5 sm:p-10'>
          <Scene shown={scene === 0}>
            <p className='font-medium'>{t('home.setup.addTo')}</p>
            <ul className='mt-3 grid gap-2'>
              {SERVERS.map((name, index) => (
                <li
                  key={name}
                  className={cn(
                    'flex items-center gap-3 rounded-xl border p-3 transition-colors duration-300',
                    index === 0 && added > 0 && 'border-ring bg-primary/5 dark:bg-ring/10',
                  )}
                >
                  <span className='grid size-10 place-items-center rounded-lg bg-muted text-sm font-medium'>{name.replace(/[^A-Z]/g, '')}</span>
                  {name}
                </li>
              ))}
            </ul>
            <p
              className={cn(
                'mt-4 justify-self-end rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition duration-300',
                added === 0 && 'opacity-50',
                added === 2 && 'scale-95 brightness-110',
              )}
            >
              {t('home.setup.addButton')}
            </p>
          </Scene>

          <Scene shown={scene === 1}>
            <ul className='grid gap-3'>
              {FEATURES.map(({ slug, icon: Icon }, index) => (
                <li key={slug} className='flex items-center gap-3 rounded-xl border p-4'>
                  <Icon className='size-5 text-primary dark:text-ring' />
                  <span className='flex-1 font-medium'>{t(`guides.${slug}.title`)}</span>
                  <span className={cn('h-6 w-11 rounded-full p-0.5 transition-colors duration-300', index < on ? 'bg-primary' : 'bg-muted-foreground/30')}>
                    <span className={cn('block size-5 rounded-full bg-white shadow-sm transition-[translate] duration-300', index < on && 'translate-x-5')} />
                  </span>
                </li>
              ))}
            </ul>
          </Scene>

          <Scene shown={scene === 2}>
            <p className='text-sm font-medium'>{t('home.setup.field')}</p>
            <p className='mt-2 flex h-10 items-center rounded-lg border border-ring px-3 ring-3 ring-ring/30'>
              {typed}
              <span className='ml-px h-5 w-px animate-pulse bg-foreground' />
            </p>
            <div className='mt-6 rounded-xl border border-discord-border bg-discord p-4 text-discord-text'>
              <DiscordMessage from='bot'>
                {/* Like the bot's real welcome message, with the member's picture beside it */}
                <Box bar='border-l-[#57f287]' className='flex gap-3'>
                  <div className='min-w-0 flex-1'>
                    {/* The whole title holds the room, so nothing moves while it's typed */}
                    <div className='grid grid-cols-1 *:[grid-area:1/1]'>
                      <div className='invisible'>
                        <BoxTitle>{title.replace('{user.name}', 'Mira')}</BoxTitle>
                      </div>
                      <BoxTitle>{typed.replace('{user.name}', 'Mira')}</BoxTitle>
                    </div>
                    <p className='mt-1 text-sm'>{t.rich('demos.welcome', RICH)}</p>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element -- Small already */}
                  <img src='/pictures/mira.webp' alt='' className='size-16 shrink-0' />
                </Box>
              </DiscordMessage>
            </div>
          </Scene>
        </div>
      </div>
    </div>
  );
}
