'use client';

import type { MeAnswer } from 'bot/api';
import { cn } from 'cn';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { Landscape } from '@/components/scene/landscape';
import { PeekingMascot } from '@/components/scene/peeking-mascot';
import { Skeleton } from '@/components/ui/skeleton';
import { useLeaving } from '@/components/unsaved-provider';
import type { DiscordUser } from '@/lib/discord';
import { ME_PAGES, mePath, type MePage } from '@/lib/pages';
import { birthdayDate } from '@/lib/me-format';

/** Makes a link cover its card, so clicking anywhere on it works. */
const COVER = 'outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring';

interface CardProps {
  name: MePage;
  path: string;
  icon: LucideIcon;
  /** How it is now, or nothing while it loads. */
  state?: string;
}

function Card({ name, path, icon: Icon, state }: CardProps) {
  const t = useTranslations('me');
  const { leaveLink } = useLeaving();
  const change = (
    <>
      {t('overview.change')} <ArrowRight className='size-3.5' />
    </>
  );
  return (
    <div className={cn('relative flex h-full gap-3 rounded-2xl border bg-muted/40 p-5', state !== undefined && 'lift')}>
      <Icon className='mt-0.5 size-5 shrink-0 text-primary dark:text-ring' />
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <h3 className='font-heading text-lg leading-tight font-extrabold wrap-break-word'>{t(`${name}.title`)}</h3>
        <p className='text-sm text-muted-foreground'>{t(`${name}.about`)}</p>
        <div className='flex min-h-5 items-center text-sm'>{state ?? <Skeleton className='h-4 w-32' />}</div>
        <div className='mt-auto flex items-center pt-2 text-sm font-medium'>
          {state === undefined ? (
            <span className='flex items-center gap-1 text-primary dark:text-ring'>{change}</span>
          ) : (
            <a
              href={mePath(path)}
              onClick={leaveLink}
              aria-label={t('overview.changeOf', { name: t(`${name}.title`) })}
              className={cn('flex items-center gap-1 rounded-sm text-primary dark:text-ring', COVER)}
            >
              {change}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/** How each of their settings is, in a few words. */
function useStates(me: MeAnswer): Record<MePage, string> {
  const t = useTranslations('me');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const next = me.reminders[0];
  const codes = Object.values(me.friendCodes).filter(Boolean).length;
  return {
    reminders: next
      ? t('overview.states.reminders', {
          count: me.reminders.length,
          next: format.dateTime(next.dueAt, { dateStyle: 'medium', timeStyle: 'short', timeZone: next.timezone }),
        })
      : t('overview.states.noReminders'),
    birthday: me.birthday ? birthdayDate(me.birthday.date, format) : t('overview.states.noBirthday'),
    friendCodes: t('overview.states.friendCodes', { count: codes, max: Object.keys(me.friendCodes).length }),
    away: me.afk
      ? t('overview.states.away', { since: format.dateTime(me.afk.since, { dateStyle: 'medium', timeStyle: 'short', timeZone }) })
      : t('overview.states.notAway'),
    privacy: t(me.hiddenOnWebsite ? 'overview.states.hidden' : 'overview.states.shown'),
    feedback: me.feedback.total > 0 ? t('overview.states.feedback', me.feedback) : t('overview.states.noFeedback'),
  };
}

function Layout({ user, states }: { user?: DiscordUser; states?: Record<MePage, string> }) {
  const t = useTranslations('me');
  return (
    <>
      <PageHeader title={t('overview.title')} />
      <div className='mx-auto w-full max-w-5xl p-4 md:py-8' aria-busy={!user || undefined}>
        <div className='relative isolate flex reveal-load items-center gap-5 rounded-3xl border p-6 sm:min-h-44 sm:p-8 sm:pr-48'>
          <Landscape banner />
          {user ? (
            // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
            <img src={user.avatar} alt='' className='size-16 shrink-0 rounded-2xl sm:size-20' />
          ) : (
            <Skeleton className='size-16 shrink-0 rounded-2xl sm:size-20' />
          )}
          <div className='grid min-w-0 flex-1'>
            <h2 className='flex h-7.5 items-center truncate font-heading text-2xl leading-tight font-black tracking-tight sm:h-11.25 sm:text-4xl'>
              {user ? user.name : <Skeleton className='h-6 w-1/2 sm:h-8' />}
            </h2>
            {/* Always two lines high on phones, where it mostly takes two */}
            <p className='mt-1 text-foreground/75 max-sm:min-h-12'>{t('overview.intro')}</p>
          </div>
          {/* Not while loading, or it would come up twice */}
          {user && <PeekingMascot className='absolute right-10 bottom-0 max-sm:hidden' />}
        </div>
        <ul className='mt-10 grid reveal-load grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3'>
          {ME_PAGES.map((page) => (
            <li key={page.path}>
              <Card name={page.name} path={page.path} icon={page.icon} state={states?.[page.name]} />
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export function MeOverview({ user, me }: { user: DiscordUser; me: MeAnswer }) {
  return <Layout user={user} states={useStates(me)} />;
}

export const MeOverviewSkeleton = () => <Layout />;
