'use client';

import type { ServerAnswer, SuggestionListAnswer, SuggestionsAnswer, SuggestionSettings } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveSuggestions } from '@/app/dashboard/[serverId]/suggestions/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { ListSetting, SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { PickerSkeleton, SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { TargetList } from '@/components/settings/target-list';
import { SuggestionList, SuggestionListSkeleton } from '@/components/suggestions/list';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';

/** The value of the option for no limit, which is saved as null. */
const NO_LIMIT = 'none';
const HOURS_A_DAY = 24;

type ToggleKey = 'enabled' | 'threads' | 'anonymous' | 'dmAuthor';

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
interface LayoutProps {
  toggle: (key: ToggleKey) => React.ReactNode;
  channel: React.ReactNode;
  staff: React.ReactNode;
  limit: React.ReactNode;
  hours: React.ReactNode;
  /** The suggestions themselves, under their settings. */
  list: React.ReactNode;
  /** A channel threads can't be started in, which the bot has to be allowed to first. */
  noThreads?: string;
  idOf: (key: string) => string;
}

function Layout({ toggle, channel, staff, limit, hours, list, noThreads, idOf }: LayoutProps) {
  const t = useTranslations('suggestionsPage');
  const setting = (key: ToggleKey, hint = t(`${key}.hint`)) => (
    <Setting id={idOf(key)} label={t(`${key}.label`)} hint={hint}>
      {toggle(key)}
    </Setting>
  );
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('general')}>
        {setting('enabled')}
        <Setting id={idOf('channel')} label={t('channel.label')} hint={t('channel.hint')} wide>
          {channel}
        </Setting>
        {setting('threads', noThreads && t('threads.blocked', { channel: noThreads }))}
        {setting('anonymous')}
      </Section>
      <Section title={t('answers')}>
        <ListSetting label={t('staffRoles.label')} hint={t('staffRoles.hint')}>
          {staff}
        </ListSetting>
        {setting('dmAuthor')}
      </Section>
      <Section title={t('limits')} hint={t('limitsHint')}>
        <Setting id={idOf('limit')} label={t('limitCount.label')} hint={t('limitCount.hint')} wide>
          {limit}
        </Setting>
        <Setting id={idOf('hours')} label={t('limitHours.label')} hint={t('limitHours.hint')} wide>
          {hours}
        </Setting>
      </Section>
      {list}
    </div>
  );
}

export function SuggestionsPage({ server, suggestions, list }: { server: ServerAnswer; suggestions: SuggestionsAnswer; list: SuggestionListAnswer }) {
  const t = useTranslations();
  const id = useId();
  const { limits, blockedChannels, noThreadChannels } = suggestions;
  const { settings, change, bar } = useDraft({
    loaded: suggestions,
    settingsOf: (loaded) => loaded.settings,
    problemOf: () => null,
    save: (draft, { version }) => saveSuggestions(server.id, { settings: draft, version }),
  });
  const set = (changes: Partial<SuggestionSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (key: string) => `${id}-${key}`;
  const channel = server.channels.find((entry) => entry.id === settings.channelId);

  return (
    <>
      <PageHeader title={t('guides.suggestions.title')} />
      <Layout
        idOf={idOf}
        list={<SuggestionList server={server} list={list} />}
        noThreads={settings.threads && channel && noThreadChannels.includes(channel.id) ? channel.name : undefined}
        toggle={(key) => <Switch id={idOf(key)} checked={settings[key]} onCheckedChange={(checked) => set({ [key]: checked })} />}
        channel={
          <ChannelSelect
            id={idOf('channel')}
            server={server}
            value={settings.channelId}
            none={t('suggestionsPage.channel.none')}
            kinds={POST_CHANNELS}
            blocked={blockedChannels}
            className={SELECT_WIDTH}
            onChange={(channelId) => set({ channelId })}
          />
        }
        staff={<TargetList kind='role' server={server} max={limits.staffRoles} ids={settings.staffRoles} onChange={(staffRoles) => set({ staffRoles })} />}
        limit={
          <Select value={String(settings.limitCount ?? NO_LIMIT)} onValueChange={(value) => set({ limitCount: value === NO_LIMIT ? null : Number(value) })}>
            <SelectTrigger id={idOf('limit')} className={SELECT_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_LIMIT}>{t('suggestionsPage.limitCount.none')}</SelectItem>
              {limits.counts.map((count) => (
                <SelectItem key={count} value={String(count)}>
                  {t('suggestionsPage.limitCount.count', { count })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        hours={
          <Select
            value={String(settings.limitHours)}
            // Only matters with a limit
            disabled={settings.limitCount === null}
            onValueChange={(value) => set({ limitHours: Number(value) })}
          >
            <SelectTrigger id={idOf('hours')} className={SELECT_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {limits.hours.map((hours) => (
                <SelectItem key={hours} value={String(hours)}>
                  {hours < HOURS_A_DAY
                    ? t('suggestionsPage.limitHours.hours', { count: hours })
                    : t('suggestionsPage.limitHours.days', { count: hours / HOURS_A_DAY })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** The suggestions page while it loads: the same texts, with skeletons of the controls. */
export function SuggestionsSkeleton() {
  const t = useTranslations('guides.suggestions');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout
        idOf={(key) => key}
        toggle={() => <SwitchSkeleton />}
        channel={<SelectSkeleton />}
        staff={<PickerSkeleton />}
        limit={<SelectSkeleton />}
        hours={<SelectSkeleton />}
        list={<SuggestionListSkeleton />}
      />
    </div>
  );
}
