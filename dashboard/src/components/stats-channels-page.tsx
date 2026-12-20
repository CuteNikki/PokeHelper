'use client';

import type { ServerAnswer, StatsAnswer, StatsChannelSettings, StatsKind } from 'bot/api';
import { Plus, TriangleAlert, Volume2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveStats } from '@/app/dashboard/[serverId]/stats-channels/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { CategorySelect } from '@/components/settings/category-select';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { RoleSelect } from '@/components/settings/role-select';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { SwitchSkeleton } from '@/components/settings/skeletons';
import { Count } from '@/components/settings/target-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { COUNT_PLACEHOLDER, statsNameOf, STATS_KINDS } from '@/lib/stats-channels';

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
function Layout({ enabled, id, children }: { enabled: React.ReactNode; id?: string; children: React.ReactNode }) {
  const t = useTranslations('statsChannelsPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('general')}>
        <Setting id={id} label={t('enabled.label')} hint={t('enabled.hint')}>
          {enabled}
        </Setting>
      </Section>
      {children}
    </div>
  );
}

interface ChannelSectionProps {
  entry: StatsChannelSettings;
  server: ServerAnswer;
  answer: StatsAnswer;
  onChange: (changes: Partial<StatsChannelSettings>) => void;
  onRemove: () => void;
}

/** One stats channel: what it counts, where a new one goes, and what its name says, with how it looks now. */
function ChannelSection({ entry, server, answer, onChange, onRemove }: ChannelSectionProps) {
  const t = useTranslations('statsChannelsPage');
  const locale = useLocale();
  const id = useId();
  const { counts, defaults, blockedCategories, canUseServer, limits } = answer;
  const channel = entry.channelId ? server.channels.find((candidate) => candidate.id === entry.channelId) : undefined;
  const isNew = entry.channelId === null;
  const role = entry.roleId ? server.roles.find((candidate) => candidate.id === entry.roleId) : undefined;
  const count = entry.kind === 'role' ? (counts.roles[entry.roleId ?? ''] ?? 0) : counts[entry.kind];
  const category = entry.categoryId ? server.categories.find((candidate) => candidate.id === entry.categoryId) : undefined;
  const canMake = category ? !blockedCategories.includes(category.id) : canUseServer;
  // A name that's still a kind's default follows the kind, so picking another doesn't leave "Members" on a count of bots
  const changeKind = (kind: StatsKind) =>
    onChange({ kind, roleId: kind === 'role' ? entry.roleId : null, ...(entry.name === defaults[entry.kind] ? { name: defaults[kind] } : {}) });

  return (
    <Section
      title={channel?.name ?? (isNew ? t('channel.new') : t(`kinds.${entry.kind}`))}
      action={
        <Button type='button' variant='outline' size='sm' onClick={onRemove}>
          {t('channel.remove')}
        </Button>
      }
    >
      <Setting id={`${id}-kind`} label={t('channel.kind.label')} hint={t('channel.kind.hint')} wide>
        <Select value={entry.kind} onValueChange={(value) => changeKind(value as StatsKind)}>
          <SelectTrigger id={`${id}-kind`} className={SELECT_WIDTH}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATS_KINDS.map((kind) => (
              <SelectItem key={kind} value={kind}>
                {t(`kinds.${kind}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Setting>
      {entry.kind === 'role' && (
        <Setting id={`${id}-role`} label={t('channel.role.label')} hint={t('channel.role.hint')} wide>
          <RoleSelect id={`${id}-role`} server={server} value={entry.roleId} className={SELECT_WIDTH} onChange={(roleId) => onChange({ roleId })} />
        </Setting>
      )}
      {isNew && (
        <Setting id={`${id}-category`} label={t('channel.category.label')} hint={t('channel.category.hint')} wide>
          <CategorySelect
            id={`${id}-category`}
            server={server}
            value={entry.categoryId}
            none={t('channel.category.none')}
            blocked={blockedCategories}
            className={SELECT_WIDTH}
            onChange={(categoryId) => onChange({ categoryId })}
          />
        </Setting>
      )}
      <Setting id={`${id}-name`} label={t('channel.name.label')} hint={t('channel.name.hint')} wide>
        <Input
          id={`${id}-name`}
          value={entry.name}
          maxLength={limits.name}
          placeholder={defaults[entry.kind]}
          className={SELECT_WIDTH}
          onChange={(event) => onChange({ name: event.target.value })}
        />
      </Setting>
      <p className='flex items-center gap-2 text-sm text-muted-foreground'>
        <span className='shrink-0'>{t('channel.preview')}</span>
        <Volume2 className='size-4 shrink-0' />
        <span className='min-w-0 truncate whitespace-pre text-foreground'>{statsNameOf(entry.name, count, role?.name ?? null, locale)}</span>
      </p>
      {isNew && !canMake && (
        <p role='status' className='flex gap-2 text-sm text-muted-foreground'>
          <TriangleAlert className='mt-0.5 size-4 shrink-0 text-destructive' />
          <span className='min-w-0'>{category ? t('channel.blocked', { category: category.name }) : t('channel.blockedServer')}</span>
        </p>
      )}
    </Section>
  );
}

export function StatsChannelsPage({ server, stats }: { server: ServerAnswer; stats: StatsAnswer }) {
  const t = useTranslations();
  const tPage = useTranslations('statsChannelsPage');
  const id = useId();
  const { answer, settings, change, bar } = useDraft({
    loaded: stats,
    settingsOf: (loaded) => loaded.settings,
    problemOf: ({ channels }) => {
      if (channels.some(({ name }) => !name.includes(COUNT_PLACEHOLDER))) return tPage('noCount');
      if (channels.some(({ kind, roleId }) => kind === 'role' && !roleId)) return tPage('noRole');
      return null;
    },
    save: (draft, { version }) => saveStats(server.id, { settings: draft, version }),
  });
  const { channels, enabled } = settings;
  const { limits, defaults } = answer;
  const changeChannels = (update: (list: StatsChannelSettings[]) => StatsChannelSettings[]) =>
    change((before) => ({ ...before, channels: update(before.channels) }));
  const add = () =>
    changeChannels((list) => [...list, { id: crypto.randomUUID(), channelId: null, kind: 'members', roleId: null, name: defaults.members, categoryId: null }]);

  return (
    <>
      <PageHeader title={t('guides.stats-channels.title')} />
      <Layout id={id} enabled={<Switch id={id} checked={enabled} onCheckedChange={(checked) => change((before) => ({ ...before, enabled: checked }))} />}>
        {channels.map((entry) => (
          <ChannelSection
            key={entry.id}
            entry={entry}
            server={server}
            answer={answer}
            onChange={(changes) => changeChannels((list) => list.map((other) => (other.id === entry.id ? { ...other, ...changes } : other)))}
            onRemove={() => changeChannels((list) => list.filter((other) => other.id !== entry.id))}
          />
        ))}
        {channels.length === 0 && <p className='text-center text-sm text-muted-foreground'>{tPage('none')}</p>}
        <div className='flex items-center gap-2'>
          <Button type='button' variant='outline' disabled={channels.length >= limits.channels} onClick={add}>
            <Plus />
            {tPage('add')}
          </Button>
          <Count count={channels.length} max={limits.channels} />
        </div>
      </Layout>
      <SaveBar {...bar} />
    </>
  );
}

/** The stats channels page while it loads, with one stats channel. */
export function StatsChannelsSkeleton() {
  const t = useTranslations('guides.stats-channels');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout enabled={<SwitchSkeleton />}>
        <Skeleton className='h-82 rounded-2xl sm:h-60.75' />
        <Skeleton className='h-8 w-40.5 rounded-lg' />
      </Layout>
    </div>
  );
}
