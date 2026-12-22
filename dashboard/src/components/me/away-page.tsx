'use client';

import type { MeAnswer } from 'bot/api';
import { AtSign } from 'lucide-react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useId } from 'react';

import { comeBack, goAway } from '@/app/dashboard/me/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';

interface LayoutProps {
  idOf: (key: string) => string;
  away: React.ReactNode;
  reason: React.ReactNode;
  mentions: React.ReactNode;
}

function Layout({ idOf, away, reason, mentions }: LayoutProps) {
  const t = useTranslations('me.away');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.status')} hint={t('hint')}>
        <Setting id={idOf('away')} label={t('away.label')} hint={t('away.hint')}>
          {away}
        </Setting>
        <Setting id={idOf('reason')} label={t('reason.label')} hint={t('reason.hint')} wide>
          {reason}
        </Setting>
      </Section>
      <Section title={t('sections.mentions')} hint={t('mentionsHint')}>
        {mentions}
      </Section>
    </div>
  );
}

/** Who mentioned them while they're away, with a link to each message. */
function Mentions({ me }: { me: MeAnswer }) {
  const t = useTranslations('me.away');
  const format = useFormatter();
  const now = useNow();
  const mentions = me.afk?.mentions ?? [];
  if (mentions.length === 0) {
    return <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>{t(me.afk ? 'noMentions' : 'notAway')}</p>;
  }
  return (
    <ul className='grid grid-cols-1 divide-y overflow-hidden rounded-xl border'>
      {mentions.map((mention) => (
        <li key={mention.id}>
          <a
            href={mention.url}
            target='_blank'
            rel='noreferrer'
            className='flex items-center gap-3 p-3 transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
          >
            <AtSign aria-hidden className='size-5 shrink-0 text-muted-foreground' />
            <span className='grid min-w-0 flex-1'>
              <span className='truncate text-sm font-medium'>{mention.author ?? t('someone')}</span>
              <span className='truncate text-xs text-muted-foreground'>
                {[mention.server, mention.channel && `#${mention.channel}`].filter(Boolean).join(' > ') || t('unknownPlace')}
              </span>
            </span>
            {/* A minute can pass between the server and the browser saying how long ago it was */}
            <span suppressHydrationWarning className='shrink-0 text-xs text-muted-foreground'>
              {format.relativeTime(mention.at, now)}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function AwayPage({ me }: { me: MeAnswer }) {
  const t = useTranslations('me.away');
  const id = useId();
  const idOf = (key: string) => `${id}-${key}`;
  const { answer, settings, change, bar } = useDraft({
    loaded: me,
    settingsOf: (loaded) => ({ isAway: loaded.afk !== null, reason: loaded.afk?.reason ?? '' }),
    problemOf: () => null,
    save: ({ isAway, reason }) => (isAway ? goAway(reason.trim() || null) : comeBack()),
  });

  return (
    <>
      <PageHeader title={t('title')} />
      <Layout
        idOf={idOf}
        away={<Switch id={idOf('away')} checked={settings.isAway} onCheckedChange={(isAway) => change((before) => ({ ...before, isAway }))} />}
        reason={
          <Input
            id={idOf('reason')}
            value={settings.reason}
            maxLength={answer.limits.afkReason}
            placeholder={t('reason.placeholder')}
            // Only said while they're away, and forgotten once they're back
            disabled={!settings.isAway}
            className={SELECT_WIDTH}
            onChange={(event) => change((before) => ({ ...before, reason: event.target.value }))}
          />
        }
        mentions={<Mentions me={answer} />}
      />
      <SaveBar {...bar} />
    </>
  );
}

export function AwaySkeleton() {
  const t = useTranslations('me.away');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout
        idOf={(key) => key}
        away={<SwitchSkeleton />}
        reason={<SelectSkeleton />}
        mentions={
          // Most aren't away, so there are none to list
          <div className='rounded-xl border border-dashed p-6'>
            <Skeleton className='mx-auto h-5 w-48' />
          </div>
        }
      />
    </div>
  );
}
