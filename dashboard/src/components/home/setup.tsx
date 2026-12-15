'use client';

import { cn } from 'cn';
import { Cake, Hash, TrendingUp, UserPlus } from 'lucide-react';

import { Box, BoxTitle, DiscordMessage, Mention } from '@/components/home/discord';
import { useSteps } from '@/components/motion';

const STEPS = [
  { title: 'Add it to your server', text: 'It takes a few clicks, and you see which permissions it asks for.' },
  { title: 'Turn on what you like', text: 'Every feature has its own switch. Turning one off keeps its settings.' },
  { title: 'Make it yours', text: 'Change a message, and see it the way your members will.' },
];

const SERVERS = ['Pallet Town', 'Cerulean Gym', 'Raid Night'];
const FEATURES = [
  { name: 'Welcome messages', icon: UserPlus },
  { name: 'Leveling', icon: TrendingUp },
  { name: 'Counting', icon: Hash },
  { name: 'Birthdays', icon: Cake },
];
const TITLE = 'Say hi to {user.name}!';

/** What's on the window: which step, and how far it got in it. */
const FRAMES = [
  { scene: 0, at: 0, time: 1200 },
  { scene: 0, at: 1, time: 1800 },
  { scene: 0, at: 2, time: 1400 },
  ...[1200, 600, 600, 600, 2200].map((time, at) => ({ scene: 1, at, time })),
  ...Array.from({ length: TITLE.length + 1 }, (_, at) => ({ scene: 2, at, time: at === 0 ? 1000 : at === TITLE.length ? 5000 : 80 })),
];
const DURATIONS = FRAMES.map(({ time }) => time);

function Scene({ shown, children }: { shown: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'grid content-center transition [grid-area:1/1] motion-reduce:transition-none', // The one before is gone by the time the next comes in
        shown ? 'delay-200 duration-500' : 'translate-y-3 opacity-0 duration-200',
      )}
    >
      {children}
    </div>
  );
}

/** The three steps of setting the bot up, next to a window that goes through them. Clicking a step goes to it. */
export function Setup() {
  const { ref, step, setStep } = useSteps<HTMLDivElement>(DURATIONS);
  const { scene, at } = FRAMES[step];
  // Steps that are over keep how they ended, as they fade out
  const atOf = (wanted: number, end: number) => (scene === wanted ? at : scene > wanted ? end : 0);
  const added = atOf(0, 2);
  const on = atOf(1, FEATURES.length);
  const typed = TITLE.slice(0, atOf(2, TITLE.length));

  return (
    <div ref={ref} className='grid items-center gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16'>
      <ol className='grid gap-2'>
        {STEPS.map(({ title, text }, index) => (
          <li key={title}>
            <button
              type='button'
              aria-current={index === scene ? 'step' : undefined}
              onClick={() => setStep(FRAMES.findIndex((frame) => frame.scene === index))}
              className='group flex w-full gap-4 rounded-2xl p-4 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-muted'
            >
              <span className='grid size-9 shrink-0 place-items-center rounded-full border font-heading font-extrabold transition-colors group-aria-[current]:border-primary group-aria-[current]:bg-primary group-aria-[current]:text-primary-foreground'>
                {index + 1}
              </span>
              <span>
                <span className='block font-heading text-xl font-extrabold'>{title}</span>
                <span className='mt-1 block text-pretty text-muted-foreground'>{text}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div aria-hidden className='overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-primary/10 dark:shadow-black/40'>
        <div className='flex h-10 items-center gap-1.5 border-b px-4'>
          {STEPS.map(({ title }) => (
            <span key={title} className='size-2.5 rounded-full bg-muted-foreground/25' />
          ))}
        </div>
        <div className='grid min-h-112 p-5 sm:p-10'>
          <Scene shown={scene === 0}>
            <p className='font-medium'>Add Poke Helper to</p>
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
              Add to server
            </p>
          </Scene>

          <Scene shown={scene === 1}>
            <ul className='grid gap-3'>
              {FEATURES.map(({ name, icon: Icon }, index) => (
                <li key={name} className='flex items-center gap-3 rounded-xl border p-4'>
                  <Icon className='size-5 text-primary dark:text-ring' />
                  <span className='flex-1 font-medium'>{name}</span>
                  <span className={cn('h-6 w-11 rounded-full p-0.5 transition-colors duration-300', index < on ? 'bg-primary' : 'bg-muted-foreground/30')}>
                    <span className={cn('block size-5 rounded-full bg-white shadow-sm transition-[translate] duration-300', index < on && 'translate-x-5')} />
                  </span>
                </li>
              ))}
            </ul>
          </Scene>

          <Scene shown={scene === 2}>
            <p className='text-sm font-medium'>Title</p>
            <p className='mt-2 flex h-10 items-center rounded-lg border border-ring px-3 ring-3 ring-ring/30'>
              {typed}
              <span className='ml-px h-5 w-px animate-pulse bg-foreground' />
            </p>
            <div className='mt-6 rounded-xl border border-discord-border bg-discord p-4 text-discord-text'>
              <DiscordMessage from='bot'>
                <Box bar='border-l-[#57f287]'>
                  <BoxTitle>{typed.replace('{user.name}', 'Mira') || ' '}</BoxTitle>
                  <p className='mt-1'>
                    Welcome to <strong>Pallet Town</strong>, <Mention>Mira</Mention>! You&apos;re trainer <strong>#1,284</strong> here.
                  </p>
                </Box>
              </DiscordMessage>
            </div>
          </Scene>
        </div>
      </div>
    </div>
  );
}
