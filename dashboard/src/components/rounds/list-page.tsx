'use client';

import type { RoundsAnswer, RoundSummary, ServerAnswer } from 'bot/api';
import { Timer } from 'lucide-react';
import { useNow, useTranslations } from 'next-intl';

import { PageHeader } from '@/components/page-header';
import { NewRoundDialog } from '@/components/rounds/new-round-dialog';
import { ItemList, ItemListSkeleton, ItemRow } from '@/components/settings/item-list';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section } from '@/components/settings/section';
import { Skeleton } from '@/components/ui/skeleton';
import { serverPath } from '@/lib/pages';
import { lengthName, roundName, ROUNDS_PATH, timeLeft } from '@/lib/rounds';

function Layout({ action, children }: { action: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('roundsPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('title')} hint={t('hint')} action={action}>
        {children}
      </Section>
    </div>
  );
}

function RoundRow({ serverId, round, enabled }: { serverId: string; round: RoundSummary; enabled: boolean }) {
  const t = useTranslations('roundsPage');
  const tRounds = useTranslations('rounds');
  const left = timeLeft(round.to, useNow().getTime());
  const leader = round.leader === null ? t('noLeader') : t('leader', { name: round.leader });
  return (
    <ItemRow
      href={serverPath(serverId, `${ROUNDS_PATH}/${round.id}`)}
      icon={Timer}
      name={roundName(round, tRounds)}
      // One without a name says its length there already
      hint={round.name === null ? leader : `${lengthName(round, tRounds)} · ${leader}`}
      state={enabled ? { tone: 'good', label: t(`left.${left.unit}`, { count: left.count }) } : { tone: 'idle', label: t('off') }}
    />
  );
}

/** A server's rounds, the leaderboards that start over, and how each is going. */
export function RoundsPage({ server, rounds: { enabled, rounds, limits } }: { server: ServerAnswer; rounds: RoundsAnswer }) {
  const t = useTranslations('roundsPage');
  return (
    <>
      <PageHeader title={t('title')} back={{ href: serverPath(server.id, 'leveling'), label: t('back.leveling') }} />
      <Layout action={<NewRoundDialog server={server} limits={limits} isFull={rounds.length >= limits.rounds} />}>
        <ItemList count={rounds.length} max={limits.rounds} none={t('none')}>
          {rounds.map((round) => (
            <RoundRow key={round.id} serverId={server.id} round={round} enabled={enabled} />
          ))}
        </ItemList>
      </Layout>
    </>
  );
}

export function RoundsSkeleton() {
  const t = useTranslations('roundsPage');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} back={{ label: t('back.leveling') }} />
      <Layout action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}>
        <ItemListSkeleton />
      </Layout>
    </div>
  );
}
