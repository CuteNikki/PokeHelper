'use client';

import type { LevelingAnswer, LevelingSettings, ServerAnswer } from 'bot/api';
import { Copy, ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { toast } from 'sonner';

import { saveLeveling } from '@/app/dashboard/[serverId]/leveling/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect } from '@/components/settings/channel-select';
import { RoleSelect } from '@/components/settings/role-select';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { type Entry, EntryList, TargetList } from '@/components/settings/target-list';
import type { TargetKind } from '@/components/settings/targets';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { leaderboardPath } from '@/lib/leaderboard';
import { isLevel, isMultiplier, levelingProblem, nextRewardLevel } from '@/lib/leveling';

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
  filter: (key: KeysOf<string[]>, kind: TargetKind) => React.ReactNode;
  idOf: (key: string) => string;
}

function Layout({ limits, toggle, channel, role, rewards, multipliers, link, filter, idOf }: LayoutProps) {
  const t = useTranslations('levelingPage');
  const setting = (key: Exclude<keyof LevelingSettings, 'rewards' | 'channelMultipliers' | 'roleMultipliers'>, control: React.ReactNode, wide?: boolean) => (
    <Setting id={idOf(key)} label={t(`settings.${key}.label`)} hint={t(`settings.${key}.hint`)} wide={wide}>
      {control}
    </Setting>
  );
  return (
    <div className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:py-8'>
      <Section title={t('sections.general')}>
        {setting('enabled', toggle('enabled'))}
        {setting('voiceXp', toggle('voiceXp'))}
      </Section>
      <Section title={t('sections.levelUps')}>
        {setting('levelUpMessages', toggle('levelUpMessages'))}
        {setting('levelUpChannelId', channel('levelUpChannelId'), true)}
      </Section>
      <Section title={t('sections.rewards')} hint={t('rewardsHint', { max: limits.level })}>
        {rewards}
      </Section>
      <Section title={t('sections.multipliers')} hint={t('multipliersHint', { max: limits.multiplier })}>
        {(['channelMultipliers', 'roleMultipliers'] as const).map((key) => (
          <div key={key} className='grid grid-cols-1 gap-2'>
            <h3 className='text-sm font-medium'>{t(key)}</h3>
            {multipliers(key)}
          </div>
        ))}
      </Section>
      <Section title={t('sections.winners')} hint={t('winnersHint')}>
        {setting('weeklyReward', role('weeklyReward'), true)}
        {setting('weeklyResetMessages', toggle('weeklyResetMessages'))}
        {setting('monthlyReward', role('monthlyReward'), true)}
        {setting('monthlyResetMessages', toggle('monthlyResetMessages'))}
        {setting('winnersChannelId', channel('winnersChannelId'), true)}
      </Section>
      <Section title={t('sections.website')}>
        {setting('publicLeaderboard', toggle('publicLeaderboard'))}
        <Setting label={t('link.label')} hint={t('link.hint')} wide>
          {link}
        </Setting>
      </Section>
      <Section title={t('sections.filters')} hint={t('filtersHint')}>
        {FILTERS.map(({ key, kind }) => (
          <div key={key} className='grid grid-cols-1 gap-2'>
            <div>
              <h3 className='text-sm font-medium'>{t(`settings.${key}.label`)}</h3>
              <p className='text-sm text-muted-foreground'>{t(`settings.${key}.hint`)}</p>
            </div>
            {filter(key, kind)}
          </div>
        ))}
      </Section>
    </div>
  );
}

/** Opens the leaderboard's page or copies its address. The buttons stay in their place while there's no page yet. */
function LeaderboardLink({ serverId, isThere }: { serverId: string; isThere: boolean }) {
  const t = useTranslations('levelingPage.link');
  const path = leaderboardPath(serverId);
  const copy = () =>
    navigator.clipboard.writeText(new URL(path, window.location.origin).href).then(
      () => toast.success(t('copied')),
      () => toast.error(t('notCopied')),
    );
  return (
    <div className='grid grid-cols-2 gap-2 @md/field-group:w-52'>
      <Button variant='outline' disabled={!isThere} onClick={() => window.open(path, '_blank', 'noopener')}>
        <ExternalLink />
        {t('open')}
      </Button>
      <Button variant='outline' disabled={!isThere} onClick={copy}>
        <Copy />
        {t('copy')}
      </Button>
    </div>
  );
}

export function LevelingPage({ server, leveling }: { server: ServerAnswer; leveling: LevelingAnswer }) {
  const t = useTranslations();
  const id = useId();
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
        link={<LeaderboardLink serverId={server.id} isThere={answer.settings.enabled && answer.settings.publicLeaderboard} />}
        filter={(key, kind) => <TargetList kind={kind} server={server} max={limits.list} ids={settings[key]} onChange={(ids) => set({ [key]: ids })} />}
      />
      <SaveBar {...bar} />
    </>
  );
}

/** The leveling page while it loads: the same texts, with skeletons of the controls. */
export function LevelingSkeleton() {
  const t = useTranslations();
  const select = <Skeleton className={`h-8 rounded-lg ${SELECT_WIDTH}`} />;
  const picker = <Skeleton className='h-7 w-28 rounded-lg' />;
  return (
    <div aria-busy>
      <PageHeader title={t('guides.leveling.title')} />
      <Layout
        limits={LOADING_LIMITS}
        idOf={(key) => key}
        toggle={() => <Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />}
        channel={() => select}
        role={() => select}
        rewards={picker}
        multipliers={() => picker}
        link={<Skeleton className='h-8 w-full rounded-lg @md/field-group:w-52' />}
        filter={() => picker}
      />
    </div>
  );
}
