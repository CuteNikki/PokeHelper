'use client';

import type { LevelingAnswer, LevelingMessageKind, LevelingSettings, ServerAnswer } from 'bot/api';
import { ChartNoAxesColumn, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { saveLeveling } from '@/app/dashboard/[serverId]/leveling/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect } from '@/components/settings/channel-select';
import { LeaderboardAddress, LeaderboardAddressSetting } from '@/components/settings/leaderboard-address';
import { ListSetting, SETTINGS_PAGE } from '@/components/settings/list-setting';
import { RoleSelect } from '@/components/settings/role-select';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { PickerSkeleton, SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { type Entry, EntryList, TargetList } from '@/components/settings/target-list';
import type { TargetKind } from '@/components/settings/targets';
import { WebsiteLink, WebsiteLinkSetting } from '@/components/settings/website-link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useLeaving } from '@/components/unsaved-provider';
import { useDraft } from '@/hooks/use-draft';
import { leaderboardPath } from '@/lib/leaderboard';
import { ACTIVITY_PATH } from '@/lib/activity';
import { isLevel, isMultiplier, levelingProblem, nextRewardLevel } from '@/lib/leveling';
import { serverPath } from '@/lib/pages';

/** Twice the XP is what most multipliers are for, and what /leveling-config starts with too. */
const NEW_MULTIPLIER = 2;

type ShownLimits = Pick<LevelingAnswer['limits'], 'level' | 'multiplier'>;
/** What the texts say while the bot's real limits load, so they're as long as they will be. */
const LOADING_LIMITS: ShownLimits = { level: 1000, multiplier: 10 };

/** The settings of a type, by name. */
type KeysOf<T> = { [Key in keyof LevelingSettings]: LevelingSettings[Key] extends T ? Key : never }[keyof LevelingSettings];

const FILTERS: { key: KeysOf<string[]>; kind: TargetKind }[] = [
  { key: 'ignoredChannels', kind: 'channel' },
  { key: 'enabledChannels', kind: 'channel' },
  { key: 'ignoredRoles', kind: 'role' },
  { key: 'enabledRoles', kind: 'role' },
];

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
interface LayoutProps {
  limits: ShownLimits;
  toggle: (key: KeysOf<boolean>) => React.ReactNode;
  channel: (key: 'levelUpChannelId' | 'winnersChannelId') => React.ReactNode;
  role: (key: 'weeklyReward' | 'monthlyReward') => React.ReactNode;
  rewards: React.ReactNode;
  multipliers: (key: 'channelMultipliers' | 'roleMultipliers') => React.ReactNode;
  /** The buttons for the leaderboard on the website. */
  link: React.ReactNode;
  /** The button for the short address the link has, and what it is, once it's known. */
  address: React.ReactNode;
  shortAddress?: string | null;
  filter: (key: KeysOf<string[]>, kind: TargetKind) => React.ReactNode;
  /** The button to the announcements' own page, opened at one of them. */
  messages: (kind: LevelingMessageKind) => React.ReactNode;
  /** The button to the page about what members did. */
  activity: React.ReactNode;
  idOf: (key: string) => string;
}

function Layout({ limits, toggle, channel, role, rewards, multipliers, link, address, shortAddress, filter, messages, activity, idOf }: LayoutProps) {
  const t = useTranslations('levelingPage');
  const setting = (key: Exclude<keyof LevelingSettings, 'rewards' | 'channelMultipliers' | 'roleMultipliers'>, control: React.ReactNode, wide?: boolean) => (
    <Setting id={idOf(key)} label={t(`settings.${key}.label`)} hint={t(`settings.${key}.hint`)} wide={wide}>
      {control}
    </Setting>
  );
  const message = (about: 'levelUp' | 'winners') => (
    <Setting label={t('message.label')} hint={t(`message.hint.${about}`)} wide>
      {messages(about === 'winners' ? 'weekly' : about)}
    </Setting>
  );
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('sections.general')}>
        {setting('enabled', toggle('enabled'))}
        {setting('voiceXp', toggle('voiceXp'))}
        <Setting label={t('activity.label')} hint={t('activity.hint')} wide>
          {activity}
        </Setting>
      </Section>
      <Section title={t('sections.levelUps')}>
        {setting('levelUpMessages', toggle('levelUpMessages'))}
        {setting('levelUpChannelId', channel('levelUpChannelId'), true)}
        {message('levelUp')}
      </Section>
      <Section title={t('sections.rewards')} hint={t('rewardsHint', { max: limits.level })}>
        {rewards}
      </Section>
      <Section title={t('sections.multipliers')} hint={t('multipliersHint', { max: limits.multiplier })}>
        {(['channelMultipliers', 'roleMultipliers'] as const).map((key) => (
          <ListSetting key={key} label={t(key)}>
            {multipliers(key)}
          </ListSetting>
        ))}
      </Section>
      <Section title={t('sections.winners')} hint={t('winnersHint')}>
        {setting('weeklyReward', role('weeklyReward'), true)}
        {setting('weeklyResetMessages', toggle('weeklyResetMessages'))}
        {setting('monthlyReward', role('monthlyReward'), true)}
        {setting('monthlyResetMessages', toggle('monthlyResetMessages'))}
        {setting('winnersChannelId', channel('winnersChannelId'), true)}
        {message('winners')}
      </Section>
      <Section title={t('sections.website')}>
        {setting('publicLeaderboard', toggle('publicLeaderboard'))}
        <LeaderboardAddressSetting address={shortAddress}>{address}</LeaderboardAddressSetting>
        <WebsiteLinkSetting>{link}</WebsiteLinkSetting>
      </Section>
      <Section title={t('sections.filters')} hint={t('filtersHint')}>
        {FILTERS.map(({ key, kind }) => (
          <ListSetting key={key} label={t(`settings.${key}.label`)} hint={t(`settings.${key}.hint`)}>
            {filter(key, kind)}
          </ListSetting>
        ))}
      </Section>
    </div>
  );
}

export function LevelingPage({ server, leveling }: { server: ServerAnswer; leveling: LevelingAnswer }) {
  const t = useTranslations();
  const id = useId();
  const { leaveLink } = useLeaving();
  const { limits } = leveling;
  const { answer, settings, change, bar } = useDraft({
    loaded: leveling,
    settingsOf: (loaded) => loaded.settings,
    problemOf: (draft) => {
      const problem = levelingProblem(draft, limits);
      return problem && t(`levelingPage.problems.${problem}`, { max: limits[problem] });
    },
    save: (draft, { version }) => saveLeveling(server.id, { settings: draft, version }),
  });
  // Saved on its own, so it's kept apart from the draft
  const [website, setWebsite] = useState(leveling.website);
  const set = (changes: Partial<LevelingSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (key: string) => `${id}-${key}`;

  // Where nothing is announced, there's no channel to pick
  const isAnnounced = {
    levelUpChannelId: settings.levelUpMessages,
    winnersChannelId: settings.weeklyResetMessages || settings.monthlyResetMessages,
  };

  return (
    <>
      <PageHeader title={t('guides.leveling.title')} />
      <Layout
        limits={limits}
        idOf={idOf}
        toggle={(key) => <Switch id={idOf(key)} checked={settings[key]} onCheckedChange={(checked) => set({ [key]: checked })} />}
        channel={(key) => (
          <ChannelSelect
            id={idOf(key)}
            server={server}
            value={settings[key]}
            none={t(`levelingPage.settings.${key}.none`)}
            disabled={!isAnnounced[key]}
            className={SELECT_WIDTH}
            onChange={(channelId) => set({ [key]: channelId })}
          />
        )}
        role={(key) => (
          <RoleSelect id={idOf(key)} server={server} value={settings[key]} className={SELECT_WIDTH} onChange={(roleId) => set({ [key]: roleId })} />
        )}
        rewards={
          <EntryList
            kind='role'
            server={server}
            max={limits.list}
            givable
            entries={settings.rewards.map(({ roleId, level }): Entry => ({ id: roleId, value: level }))}
            initial={nextRewardLevel(settings, limits)}
            isValid={(level) => isLevel(level, limits)}
            valueLabel={t('levelingPage.level')}
            prefix={t('levelingPage.level')}
            onChange={(entries) => set({ rewards: entries.map(({ id: roleId, value }) => ({ roleId, level: value })) })}
          />
        }
        multipliers={(key) => (
          <EntryList
            kind={key === 'roleMultipliers' ? 'role' : 'channel'}
            server={server}
            max={limits.multipliers}
            entries={settings[key].map(({ id: targetId, multiplier }): Entry => ({ id: targetId, value: multiplier }))}
            initial={NEW_MULTIPLIER}
            isValid={(multiplier) => isMultiplier(multiplier, limits)}
            valueLabel={t('levelingPage.multiplier')}
            suffix='x'
            onChange={(entries) => set({ [key]: entries.map(({ id: targetId, value }) => ({ id: targetId, multiplier: value })) })}
          />
        )}
        address={<LeaderboardAddress serverId={server.id} website={website} page='leveling' onSaved={setWebsite} />}
        shortAddress={website.address}
        link={<WebsiteLink path={leaderboardPath(website.address ?? server.id)} isThere={answer.settings.enabled && answer.settings.publicLeaderboard} />}
        messages={(kind) => (
          <Button variant='outline' className={SELECT_WIDTH} asChild>
            <a href={serverPath(server.id, `leveling/messages?message=${kind}`)} onClick={leaveLink}>
              <Pencil />
              {t('levelingPage.message.edit')}
            </a>
          </Button>
        )}
        activity={
          <Button variant='outline' className={SELECT_WIDTH} asChild>
            <a href={serverPath(server.id, ACTIVITY_PATH)} onClick={leaveLink}>
              <ChartNoAxesColumn />
              {t('levelingPage.activity.open')}
            </a>
          </Button>
        }
        filter={(key, kind) => <TargetList kind={kind} server={server} max={limits.list} ids={settings[key]} onChange={(ids) => set({ [key]: ids })} />}
      />
      <SaveBar {...bar} />
    </>
  );
}

/** The leveling page while it loads: the same texts, with skeletons of the controls. */
export function LevelingSkeleton() {
  const t = useTranslations();
  const select = <SelectSkeleton />;
  const picker = <PickerSkeleton />;
  return (
    <div aria-busy>
      <PageHeader title={t('guides.leveling.title')} />
      <Layout
        limits={LOADING_LIMITS}
        idOf={(key) => key}
        toggle={() => <SwitchSkeleton />}
        channel={() => select}
        role={() => select}
        rewards={picker}
        multipliers={() => picker}
        address={<Skeleton className='h-8 w-full rounded-lg @md/field-group:w-52' />}
        link={<Skeleton className='h-8 w-full rounded-lg @md/field-group:w-52' />}
        filter={() => picker}
        messages={() => select}
        activity={select}
      />
    </div>
  );
}
