import { connection } from 'next/server';
import { getFormatter, getTranslations } from 'next-intl/server';
import { useTranslations } from 'next-intl';

import { Reveal } from '@/components/motion';
import { ServerIcon } from '@/components/server-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchHome } from '@/lib/bot';
import { order } from '@/lib/order';

const GRID = 'grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4';
/** Always a line high, also before counting began, so nothing moves when it comes. */
const SINCE = 'mt-6 min-h-[1lh] text-sm text-pretty text-muted-foreground';
const NUMBER = 'font-heading text-4xl font-black tracking-tight tabular-nums sm:text-5xl';

/** The section with its title, which goes with the numbers, so there's none while the bot doesn't answer. */
function Frame({ title, busy, children }: { title: React.ReactNode; busy?: boolean; children: React.ReactNode }) {
  return (
    <Reveal className='shell pt-20 sm:pt-28'>
      {title}
      <div aria-busy={busy} className='mt-12 reveal-item' style={order(1)}>
        {children}
      </div>
    </Reveal>
  );
}

/** What's counted, in the order it's shown. */
const STATS = ['servers', 'members', 'commands', 'uses'] as const;

/**
 * How much Poke Helper is used, and the biggest servers it's on that are public in Discord's server discovery. Without an answer from the
 * bot, it's left out.
 */
export async function Showcase({ title }: { title: React.ReactNode }) {
  // Asked on every visit, never while building
  await connection();
  const [home, t, format] = await Promise.all([fetchHome(), getTranslations('home.showcase'), getFormatter()]);
  if (!home) return null;
  const values = { servers: home.servers, members: home.members, commands: home.usage.total.commands, uses: home.usage.total.interactions };
  return (
    <Frame title={title}>
      <dl className={GRID}>
        {STATS.map((key) => (
          // The label first, as a list of terms wants it, but under the number, which lines up with the others' at the top
          <div key={key} className='flex flex-col-reverse justify-end gap-1'>
            <dt className='text-muted-foreground'>{t(`stats.${key}`)}</dt>
            <dd className={NUMBER}>{format.number(values[key], { notation: 'compact' })}</dd>
          </div>
        ))}
      </dl>
      <p className={SINCE}>{home.usage.since !== null && t('since', { date: format.dateTime(home.usage.since, { dateStyle: 'long', timeZone: 'UTC' }) })}</p>
      {home.showcase.length > 0 && (
        <ul className='mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          {home.showcase.map((server) => (
            <li key={server.name} className='flex min-w-0 items-center gap-3 rounded-2xl border bg-muted/40 p-4'>
              <ServerIcon name={server.name} icon={server.icon} className='size-12 rounded-xl text-base' />
              <span className='grid min-w-0'>
                <span className='truncate font-heading font-extrabold'>{server.name}</span>
                <span className='text-sm text-muted-foreground'>{t('members', { count: server.members })}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Frame>
  );
}

/** The numbers while the bot is asked, in the same places. */
export function ShowcaseSkeleton({ title }: { title: React.ReactNode }) {
  const t = useTranslations('home.showcase');
  return (
    <Frame title={title} busy>
      <dl className={GRID}>
        {STATS.map((key) => (
          <div key={key} className='flex flex-col-reverse justify-end gap-1'>
            <dt className='text-muted-foreground'>{t(`stats.${key}`)}</dt>
            <dd className={NUMBER}>
              <Skeleton className='inline-block h-[0.8em] w-[2.5ch] align-middle' />
            </dd>
          </div>
        ))}
      </dl>
      <p className={SINCE} />
    </Frame>
  );
}
