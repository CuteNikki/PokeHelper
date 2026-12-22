'use client';

import type { CountingAnswer, CountingSettings, ServerAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { saveCounting } from '@/app/dashboard/[serverId]/counting/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect } from '@/components/settings/channel-select';
import { LeaderboardAddress, LeaderboardAddressSetting } from '@/components/settings/leaderboard-address';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { WebsiteLink, WebsiteLinkSetting } from '@/components/settings/website-link';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { countingPath } from '@/lib/leaderboard';

/** The value of the option for unlimited lives, which are saved as null. */
const UNLIMITED = 'unlimited';

type ToggleKey = Exclude<keyof CountingSettings, 'channelId' | 'maxLives'>;

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
interface LayoutProps {
  toggle: (key: ToggleKey) => React.ReactNode;
  channel: React.ReactNode;
  lives: React.ReactNode;
  /** The buttons for the game's page on the website. */
  link: React.ReactNode;
  /** The button for the short address the link has, and what it is, once it's known. */
  address: React.ReactNode;
  shortAddress?: string | null;
  idOf: (key: string) => string;
}

function Layout({ toggle, channel, lives, link, address, shortAddress, idOf }: LayoutProps) {
  const t = useTranslations('countingPage');
  const setting = (key: keyof CountingSettings, control: React.ReactNode, wide?: boolean) => (
    <Setting id={idOf(key)} label={t(`settings.${key}.label`)} hint={t(`settings.${key}.hint`)} wide={wide}>
      {control}
    </Setting>
  );
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.general')}>
        {setting('enabled', toggle('enabled'))}
        {setting('channelId', channel, true)}
      </Section>
      <Section title={t('sections.rules')} hint={t('rulesHint')}>
        {setting('maxLives', lives, true)}
        {setting('regenerateLives', toggle('regenerateLives'))}
        {setting('allowMath', toggle('allowMath'))}
        {setting('milestoneReactions', toggle('milestoneReactions'))}
      </Section>
      <Section title={t('sections.website')}>
        {setting('publicLeaderboard', toggle('publicLeaderboard'))}
        <LeaderboardAddressSetting address={shortAddress}>{address}</LeaderboardAddressSetting>
        <WebsiteLinkSetting>{link}</WebsiteLinkSetting>
      </Section>
    </div>
  );
}

export function CountingPage({ server, counting }: { server: ServerAnswer; counting: CountingAnswer }) {
  const t = useTranslations();
  const id = useId();
  const { answer, settings, change, bar } = useDraft({
    loaded: counting,
    settingsOf: (loaded) => loaded.settings,
    problemOf: ({ channelId }) => (channelId ? null : t('errors.noChannel')),
    save: (draft, { version }) => saveCounting(server.id, { settings: draft, version }),
  });
  // Saved on its own, so it's kept apart from the draft
  const [website, setWebsite] = useState(counting.website);
  const set = (changes: Partial<CountingSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (key: string) => `${id}-${key}`;
  // Milestones have nothing to give back when lives don't run out, or when the only one is never missing
  const canRegenerate = settings.maxLives !== null && settings.maxLives > 1;

  return (
    <>
      <PageHeader title={t('guides.counting.title')} />
      <Layout
        idOf={idOf}
        toggle={(key) => (
          <Switch
            id={idOf(key)}
            checked={settings[key]}
            disabled={key === 'regenerateLives' && !canRegenerate}
            onCheckedChange={(checked) => set({ [key]: checked })}
          />
        )}
        channel={
          <ChannelSelect
            id={idOf('channelId')}
            server={server}
            value={settings.channelId}
            kinds={['text']}
            blocked={answer.blockedChannels}
            className={SELECT_WIDTH}
            // The first channel is picked to start a game, like with /counting-config setup
            onChange={(channelId) => set({ channelId, ...(settings.channelId === null && { enabled: true }) })}
          />
        }
        lives={
          <Select value={String(settings.maxLives ?? UNLIMITED)} onValueChange={(value) => set({ maxLives: value === UNLIMITED ? null : Number(value) })}>
            <SelectTrigger id={idOf('maxLives')} className={SELECT_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNLIMITED}>{t('countingPage.settings.maxLives.unlimited')}</SelectItem>
              {answer.lives.map((count) => (
                <SelectItem key={count} value={String(count)}>
                  {t('countingPage.settings.maxLives.count', { count })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        address={<LeaderboardAddress serverId={server.id} website={website} page='counting' onSaved={setWebsite} />}
        shortAddress={website.address}
        link={<WebsiteLink path={countingPath(website.address ?? server.id)} isThere={answer.settings.enabled && answer.settings.publicLeaderboard} />}
      />
      <SaveBar {...bar} />
    </>
  );
}

/** The counting page while it loads: the same texts, with skeletons of the controls. */
export function CountingSkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.counting.title')} />
      <Layout
        idOf={(key) => key}
        toggle={() => <SwitchSkeleton />}
        channel={<SelectSkeleton />}
        lives={<SelectSkeleton />}
        address={<Skeleton className='h-8 w-full rounded-lg @md/field-group:w-52' />}
        link={<Skeleton className='h-8 w-full rounded-lg @md/field-group:w-52' />}
      />
    </div>
  );
}
