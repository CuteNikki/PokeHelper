'use client';

import type { LogEvent, LogGroup, LogsAnswer, LogSettings, ServerAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveLogs } from '@/app/dashboard/[serverId]/logs/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { ListSetting, SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { PickerSkeleton, SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { TargetList } from '@/components/settings/target-list';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { toggled } from '@/lib/lists';
import { eventsOf, LOG_GROUPS } from '@/lib/logs';

/** The value of the choice that turns a group off, which no channel's ID can be. */
const OFF = 'off';

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
interface LayoutProps {
  enabled: React.ReactNode;
  defaultChannel: React.ReactNode;
  channel: (group: LogGroup) => React.ReactNode;
  event: (event: LogEvent, group: LogGroup) => React.ReactNode;
  ignored: (key: 'ignoredChannels' | 'ignoredRoles') => React.ReactNode;
  idOf: (key: string) => string;
}

function Layout({ enabled, defaultChannel, channel, event, ignored, idOf }: LayoutProps) {
  const t = useTranslations('logsPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('general')}>
        <Setting id={idOf('enabled')} label={t('enabled.label')} hint={t('enabled.hint')}>
          {enabled}
        </Setting>
        <Setting id={idOf('default')} label={t('defaultChannel.label')} hint={t('defaultChannel.hint')} wide>
          {defaultChannel}
        </Setting>
      </Section>
      {LOG_GROUPS.map((group) => (
        <Section key={group} title={t(`groups.${group}`)}>
          <Setting id={idOf(group)} label={t('channel.label')} hint={t('channel.hint')} wide>
            {channel(group)}
          </Setting>
          {eventsOf(group).map((entry) => (
            <Setting key={entry} id={idOf(entry)} label={t(`events.${entry}.label`)} hint={t(`events.${entry}.hint`)}>
              {event(entry, group)}
            </Setting>
          ))}
        </Section>
      ))}
      <Section title={t('ignored')}>
        {(['ignoredChannels', 'ignoredRoles'] as const).map((key) => (
          <ListSetting key={key} label={t(`${key}.label`)} hint={t(`${key}.hint`)}>
            {ignored(key)}
          </ListSetting>
        ))}
      </Section>
    </div>
  );
}

export function LogsPage({ server, logs }: { server: ServerAnswer; logs: LogsAnswer }) {
  const t = useTranslations();
  const id = useId();
  const { settings, change, bar } = useDraft({
    loaded: logs,
    settingsOf: (loaded) => loaded.settings,
    problemOf: () => null,
    save: (draft, { version }) => saveLogs(server.id, { settings: draft, version }),
  });
  const set = (changes: Partial<LogSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (key: string) => `${id}-${key}`;
  const defaultChannel = server.channels.find((channel) => channel.id === settings.defaultChannelId);

  return (
    <>
      <PageHeader title={t('guides.logs.title')} />
      <Layout
        idOf={idOf}
        enabled={<Switch id={idOf('enabled')} checked={settings.enabled} onCheckedChange={(enabled) => set({ enabled })} />}
        defaultChannel={
          <ChannelSelect
            id={idOf('default')}
            server={server}
            value={settings.defaultChannelId}
            none={t('logsPage.defaultChannel.none')}
            kinds={POST_CHANNELS}
            blocked={logs.blockedChannels}
            className={SELECT_WIDTH}
            onChange={(defaultChannelId) => set({ defaultChannelId })}
          />
        }
        channel={(group) => (
          <ChannelSelect
            id={idOf(group)}
            server={server}
            value={settings.disabledGroups.includes(group) ? OFF : settings.channels[group]}
            none={defaultChannel ? t('logsPage.channel.default', { channel: defaultChannel.name }) : t('logsPage.channel.none')}
            // Without a default channel, no channel already means it isn't logged
            extra={settings.defaultChannelId || settings.disabledGroups.includes(group) ? { value: OFF, name: t('logsPage.channel.off') } : undefined}
            kinds={POST_CHANNELS}
            blocked={logs.blockedChannels}
            className={SELECT_WIDTH}
            onChange={(picked) =>
              change((before) => {
                const isOff = picked === OFF;
                const disabledGroups = LOG_GROUPS.filter((entry) => (entry === group ? isOff : before.disabledGroups.includes(entry)));
                return { ...before, disabledGroups, channels: { ...before.channels, [group]: isOff ? null : picked } };
              })
            }
          />
        )}
        event={(event, group) => (
          <Switch
            id={idOf(event)}
            checked={!settings.disabledEvents.includes(event)}
            // Without a channel nothing of the group is logged, so it wouldn't do anything
            disabled={settings.disabledGroups.includes(group) || (!settings.channels[group] && !settings.defaultChannelId)}
            onCheckedChange={() => change((before) => ({ ...before, disabledEvents: toggled(before.disabledEvents, event) }))}
          />
        )}
        ignored={(key) => (
          <TargetList
            kind={key === 'ignoredRoles' ? 'role' : 'channel'}
            server={server}
            max={logs.limit}
            ids={settings[key]}
            onChange={(ids) => set({ [key]: ids })}
          />
        )}
      />
      <SaveBar {...bar} />
    </>
  );
}

/** The logs page while it loads: the same texts, with skeletons of the controls. */
export function LogsSkeleton() {
  const t = useTranslations('guides.logs');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout
        idOf={(key) => key}
        enabled={<SwitchSkeleton />}
        defaultChannel={<SelectSkeleton />}
        channel={() => <SelectSkeleton />}
        event={() => <SwitchSkeleton />}
        ignored={() => <PickerSkeleton />}
      />
    </div>
  );
}
