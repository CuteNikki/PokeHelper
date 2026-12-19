'use client';

import type { GiveawaysAnswer, GiveawaySummary, ServerAnswer } from 'bot/api';
import { Gift, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveGiveaways } from '@/app/dashboard/[serverId]/giveaways/actions';
import { NewGiveawayDialog } from '@/components/giveaways/new-giveaway-dialog';
import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ItemList, ItemListSkeleton, ItemRow, type Tone } from '@/components/settings/item-list';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, Setting } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { serverPath } from '@/lib/pages';

interface LayoutProps {
  id?: string;
  toggle: React.ReactNode;
  action: React.ReactNode;
  drafts: React.ReactNode;
  running: React.ReactNode;
  ended: React.ReactNode;
}

function Layout({ id, toggle, action, drafts, running, ended }: LayoutProps) {
  const t = useTranslations('giveawaysPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.general')}>
        <Setting id={id} label={t('list.enabled.label')} hint={t('list.enabled.hint')}>
          {toggle}
        </Setting>
      </Section>
      <Section title={t('sections.drafts')} hint={t('list.draftsHint')} action={action}>
        {drafts}
      </Section>
      <Section title={t('sections.running')}>{running}</Section>
      <Section title={t('sections.ended')} hint={t('list.endedHint')}>
        {ended}
      </Section>
    </div>
  );
}

const TONES: Record<GiveawaySummary['status'], Tone> = { draft: 'idle', active: 'good', ended: 'open', cancelled: 'idle' };

function GiveawayRow({ server, giveaway }: { server: ServerAnswer; giveaway: GiveawaySummary }) {
  const t = useTranslations('giveawaysPage');
  const format = new Intl.DateTimeFormat(useLocale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: useTimeZone() });
  const channel = server.channels.find((entry) => entry.id === giveaway.channelId)?.name ?? t('list.deletedChannel');
  const hint = (() => {
    if (giveaway.status === 'draft') return t('list.draft', { channel });
    const when = format.format((giveaway.status === 'active' ? giveaway.endsAt : giveaway.endedAt) ?? 0);
    return t(giveaway.status === 'active' ? 'list.ends' : 'list.ended', { time: when, count: giveaway.participants });
  })();
  return (
    <ItemRow
      href={serverPath(server.id, `giveaways/${giveaway.id}`)}
      icon={Gift}
      name={giveaway.number ? t('name', { prize: giveaway.prize, number: giveaway.number }) : giveaway.prize}
      hint={hint}
      state={{ tone: TONES[giveaway.status], label: t(`states.${giveaway.status}`) }}
    />
  );
}

interface GiveawaysPageProps {
  server: ServerAnswer;
  giveaways: GiveawaysAnswer;
  /** Whether the dialog for a new one is open from the start. */
  startNew?: boolean;
}

export function GiveawaysPage({ server, giveaways, startNew }: GiveawaysPageProps) {
  const t = useTranslations();
  const id = useId();
  const { answer, settings, change, bar } = useDraft({
    loaded: giveaways,
    settingsOf: (loaded) => loaded.settings,
    problemOf: () => null,
    save: (draft) => saveGiveaways(server.id, draft),
  });
  const { limits } = answer;
  const ofStatus = (...statuses: GiveawaySummary['status'][]) => answer.giveaways.filter((giveaway) => statuses.includes(giveaway.status));
  const list = (shown: GiveawaySummary[], max: number, none: string) => (
    <ItemList count={shown.length} max={max} none={none}>
      {shown.map((giveaway) => (
        <GiveawayRow key={giveaway.id} server={server} giveaway={giveaway} />
      ))}
    </ItemList>
  );
  const drafts = ofStatus('draft');
  const ended = ofStatus('ended', 'cancelled');

  return (
    <>
      <PageHeader title={t('guides.giveaways.title')} />
      <Layout
        id={id}
        toggle={<Switch id={id} checked={settings.enabled} onCheckedChange={(enabled) => change(() => ({ enabled }))} />}
        action={<NewGiveawayDialog server={server} answer={answer} isFull={drafts.length >= limits.drafts} startOpen={startNew} />}
        drafts={list(drafts, limits.drafts, t('giveawaysPage.list.noDrafts'))}
        running={list(ofStatus('active'), limits.active, t('giveawaysPage.list.noRunning'))}
        ended={list(ended, Math.max(answer.endedTotal, ended.length), t('giveawaysPage.list.noEnded'))}
      />
      <SaveBar {...bar} />
    </>
  );
}

export function GiveawaysSkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.giveaways.title')} />
      <Layout
        toggle={<Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />}
        action={
          // As wide as the button in this language, which decides whether it fits beside the title
          <Skeleton className='shrink-0 rounded-lg'>
            <Button variant='outline' tabIndex={-1} aria-hidden className='invisible'>
              <Plus />
              {t('giveawaysPage.new.button')}
            </Button>
          </Skeleton>
        }
        drafts={<ItemListSkeleton />}
        running={<ItemListSkeleton />}
        ended={<ItemListSkeleton />}
      />
    </div>
  );
}
