import { AlarmClock, Cake, Gavel, Gift, Lightbulb, type LucideIcon, ScrollText, Star, Volume2 } from 'lucide-react';
import { cn } from 'cn';
import Link from 'next/link';

import { CountingChat, GeneralChat, TicketChat } from '@/components/home/chats';
import { GuessGame } from '@/components/home/guess-game';
import { Landscape } from '@/components/home/landscape';
import { LivelyMascot } from '@/components/home/lively-mascot';
import { Pokedex } from '@/components/home/pokedex';
import { RankCard } from '@/components/home/rank-card';
import { RoleMenu } from '@/components/home/role-menu';
import { Setup } from '@/components/home/setup';
import { Reveal } from '@/components/motion';
import { Button } from '@/components/ui/button';

const MORE: { name: string; text: string; icon: LucideIcon }[] = [
  { name: 'Moderation', text: 'Warns, timeouts and bans, with a case history.', icon: Gavel },
  { name: 'Server logs', text: 'Who changed, deleted or joined what, and when.', icon: ScrollText },
  { name: 'Giveaways', text: 'Prizes, entries and draws, with a way to claim.', icon: Gift },
  { name: 'Birthdays', text: 'Announcements and a role for the day.', icon: Cake },
  { name: 'Starboard', text: 'The messages everyone liked most, in one place.', icon: Star },
  { name: 'Suggestions', text: 'Ideas your members vote on, with an answer.', icon: Lightbulb },
  { name: 'Temporary voice', text: 'A voice channel for whoever wants one.', icon: Volume2 },
  { name: 'Reminders', text: 'Once or repeating, in your own timezone.', icon: AlarmClock },
];

/** A piece's place in the order they come in, for `reveal-load` and `reveal-item`. */
const order = (index: number) => ({ '--i': index }) as React.CSSProperties;

const BIG = 'h-12 rounded-xl px-6 text-base';

function Buttons({ outline }: { outline: string }) {
  return (
    <div className='flex flex-wrap gap-3'>
      <Button asChild className={BIG}>
        <a href='/invite'>Add to Discord</a>
      </Button>
      <Button asChild variant='outline' className={cn(BIG, outline)}>
        <Link href='/dashboard' prefetch={false}>
          Open the dashboard
        </Link>
      </Button>
    </div>
  );
}

function Title({ children, highlight }: { children: React.ReactNode; highlight: string }) {
  return (
    <h2 className='reveal-item font-heading text-4xl leading-[1.1] font-black tracking-tight text-balance sm:text-5xl'>
      {children} <span className='block text-primary dark:text-ring'>{highlight}</span>
    </h2>
  );
}

/** A feature with a demo of it, beside its text where the card is wide enough for both. */
function Feature({
  title,
  text,
  wide = false,
  className,
  children,
}: {
  title: string;
  text: string;
  wide?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Reveal className={className}>
      <section
        className={cn(
          'flex h-full reveal-item flex-col gap-8 overflow-hidden rounded-3xl border bg-muted/40 p-5 sm:p-8',
          wide && 'lg:grid lg:grid-cols-[2fr_3fr] lg:gap-10',
        )}
      >
        <div>
          <h3 className='font-heading text-2xl leading-tight font-extrabold sm:text-3xl'>{title}</h3>
          <p className='mt-2 text-pretty text-muted-foreground'>{text}</p>
        </div>
        <div className='my-auto min-w-0'>{children}</div>
      </section>
    </Reveal>
  );
}

export default function Page() {
  return (
    <>
      {/* Up to the top, under the header, which lets it through */}
      <section className='relative isolate -mt-14 flex min-h-svh items-center pt-14'>
        <Landscape />
        <div className='shell grid items-center gap-x-16 gap-y-40 py-16 pb-32 lg:grid-cols-[6fr_5fr] lg:py-10'>
          <div>
            <h1 className='reveal-load font-heading text-5xl leading-[1.02] font-black tracking-tight text-balance sm:text-6xl xl:text-7xl' style={order(0)}>
              Everything your Pokémon community needs. <span className='text-primary dark:text-ring'>In one bot.</span>
            </h1>
            <p className='mt-6 max-w-lg reveal-load text-lg text-pretty text-foreground/75 sm:text-xl' style={order(1)}>
              Games to play together, and the tools to run your server. Free, and set up in a few clicks.
            </p>
            <div className='mt-8 reveal-load' style={order(2)}>
              <Buttons outline='bg-background/60 backdrop-blur-sm' />
            </div>
          </div>
          <div className='relative reveal-load lg:mt-28' style={order(3)}>
            {/* Cut off where the window starts, so it comes up from behind it */}
            <div className='absolute right-8 bottom-full h-40 w-36 overflow-hidden sm:right-14'>
              <LivelyMascot className='absolute top-8 w-full animate-peek cursor-pointer' />
            </div>
            <GeneralChat />
          </div>
        </div>
      </section>

      <div id='features' className='shell scroll-mt-14 py-20 sm:py-28'>
        <Reveal>
          <Title highlight='Tools to run it all.'>Games to play.</Title>
        </Reveal>
        <div className='mt-12 grid gap-5 lg:grid-cols-12'>
          <Feature
            title="Who's that Pokémon?"
            text="Guess it from its silhouette, in any language, with hints when you're stuck. Go on, try it."
            wide
            className='lg:col-span-7'
          >
            <GuessGame />
          </Feature>
          <Feature title='Count up together' text='With lives, math and records. Just not twice in a row.' className='lg:col-span-5'>
            <CountingChat />
          </Feature>
          <Feature title='Level up by chatting' text='XP for messages and voice, with rank cards, role rewards and leaderboards.' className='lg:col-span-5'>
            <RankCard />
          </Feature>
          <Feature
            title='Look up any Pokémon'
            text='Types, stats, matchups, moves and where to find it, right in the chat, in English and German.'
            wide
            className='lg:col-span-7'
          >
            <Pokedex />
          </Feature>
          <Feature title='Help in private' text='Tickets with questions first, claiming, transcripts and ratings.' className='lg:col-span-6'>
            <TicketChat />
          </Feature>
          <Feature title='Roles at a click' text='Members pick their own. This menu works, too.' className='lg:col-span-6'>
            <RoleMenu />
          </Feature>
        </div>

        <Reveal>
          <ul className='mt-16 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4'>
            {MORE.map(({ name, text, icon: Icon }, index) => (
              <li key={name} className='reveal-item' style={order(index)}>
                <Icon className='size-6 text-primary dark:text-ring' />
                <h3 className='mt-3 font-heading text-lg font-extrabold'>{name}</h3>
                <p className='mt-1 text-pretty text-muted-foreground'>{text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>

      <div id='setup' className='scroll-mt-14 border-y bg-muted/30 py-20 sm:py-28'>
        <Reveal className='shell'>
          <Title highlight='Just click what you want.'>Nothing to memorize.</Title>
          <div className='mt-12 reveal-item' style={order(1)}>
            <Setup />
          </div>
        </Reveal>
      </div>

      <Reveal className='shell py-20 sm:py-28'>
        <div className='relative reveal-item overflow-hidden rounded-3xl bg-linear-to-br from-[#2c3aa5] to-[#4f74e8] px-6 pt-12 pb-52 text-white sm:p-16 sm:pb-16'>
          <h2 className='max-w-xl font-heading text-4xl leading-[1.1] font-black tracking-tight text-balance sm:text-5xl'>There&apos;s room for one more.</h2>
          <p className='mt-4 mb-8 max-w-md text-lg text-white/85'>Add Poke Helper, and pick what your server needs.</p>
          <Button asChild className={cn(BIG, 'bg-white text-[#2c3aa5] hover:bg-white/90')}>
            <a href='/invite'>Add to Discord</a>
          </Button>
          <LivelyMascot className='absolute -bottom-10 left-1/2 w-44 -translate-x-1/2 cursor-pointer sm:right-16 sm:left-auto sm:w-56 sm:translate-x-0 lg:right-28 lg:w-64' />
        </div>
      </Reveal>
    </>
  );
}
