'use client';

import type { ModmailAnswer, ModmailSettings, ServerAnswer } from 'bot/api';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveModmail } from '@/app/dashboard/[serverId]/modmail/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { ListSetting, SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, SELECT_WIDTH, Setting } from '@/components/settings/section';
import { PickerSkeleton, SelectSkeleton, SwitchSkeleton } from '@/components/settings/skeletons';
import { TargetList } from '@/components/settings/target-list';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useDraft } from '@/hooks/use-draft';

/** The value of the option to never close, which is saved as null. */
const NEVER = 'never';
const HOURS_A_DAY = 24;

/** The greeting scrolls instead of growing with its text, as nobody knows how long it is while the page loads. */
const GREETING_HEIGHT = 'h-24';

type ToggleKey = 'enabled' | 'showNames' | 'rating';

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
interface LayoutProps {
  toggle: (key: ToggleKey) => React.ReactNode;
  channel: React.ReactNode;
  pingRoles: React.ReactNode;
  greeting: React.ReactNode;
  autoClose: React.ReactNode;
  logChannel: React.ReactNode;
  /** Whether everyone can see the saved channel, so nobody can write until that's changed. */
  isPublic?: boolean;
  idOf: (key: string) => string;
}

function Layout({ toggle, channel, pingRoles, greeting, autoClose, logChannel, isPublic = false, idOf }: LayoutProps) {
  const t = useTranslations('modmailPage');
  const setting = (key: ToggleKey) => (
    <Setting id={idOf(key)} label={t(`${key}.label`)} hint={t(`${key}.hint`)}>
      {toggle(key)}
    </Setting>
  );
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('general')}>
        {setting('enabled')}
        <Setting id={idOf('channel')} label={t('channel.label')} hint={t(isPublic ? 'channel.public' : 'channel.hint')} wide>
          {channel}
        </Setting>
        <ListSetting label={t('pingRoles.label')} hint={t('pingRoles.hint')}>
          {pingRoles}
        </ListSetting>
      </Section>
      <Section title={t('answers')}>
        {setting('showNames')}
        <ListSetting label={t('greeting.label')} hint={t('greeting.hint')}>
          {greeting}
        </ListSetting>
      </Section>
      <Section title={t('closing')}>
        <Setting id={idOf('autoClose')} label={t('autoClose.label')} hint={t('autoClose.hint')} wide>
          {autoClose}
        </Setting>
        <Setting id={idOf('logChannel')} label={t('logChannel.label')} hint={t('logChannel.hint')} wide>
          {logChannel}
        </Setting>
        {setting('rating')}
      </Section>
    </div>
  );
}

export function ModmailPage({ server, modmail }: { server: ServerAnswer; modmail: ModmailAnswer }) {
  const t = useTranslations('modmailPage');
  const tGuide = useTranslations('guides.modmail');
  const id = useId();
  const { limits, publicChannels, blockedChannels, blockedLogChannels } = modmail;
  const { settings, change, bar } = useDraft({
    loaded: modmail,
    settingsOf: (loaded) => loaded.settings,
    problemOf: () => null,
    save: (draft, { version }) => saveModmail(server.id, { settings: draft, version }),
  });
  const set = (changes: Partial<ModmailSettings>) => change((before) => ({ ...before, ...changes }));
  const idOf = (key: string) => `${id}-${key}`;

  return (
    <>
      <PageHeader title={tGuide('title')} />
      <Layout
        idOf={idOf}
        isPublic={settings.channelId !== null && publicChannels.includes(settings.channelId)}
        toggle={(key) => <Switch id={idOf(key)} checked={settings[key]} onCheckedChange={(checked) => set({ [key]: checked })} />}
        channel={
          <ChannelSelect
            id={idOf('channel')}
            server={server}
            value={settings.channelId}
            none={t('channel.none')}
            kinds={['text']}
            blocked={blockedChannels}
            seenByEveryone={publicChannels}
            className={SELECT_WIDTH}
            onChange={(channelId) => set({ channelId })}
          />
        }
        pingRoles={<TargetList kind='role' server={server} max={limits.pingRoles} ids={settings.pingRoles} onChange={(pingRoles) => set({ pingRoles })} />}
        greeting={
          <Textarea
            aria-label={t('greeting.label')}
            value={settings.greeting ?? ''}
            maxLength={limits.greeting}
            placeholder={modmail.defaultGreeting}
            className={cn('field-sizing-fixed', GREETING_HEIGHT)}
            onChange={(event) => set({ greeting: event.target.value || null })}
          />
        }
        autoClose={
          <Select value={String(settings.autoCloseHours ?? NEVER)} onValueChange={(value) => set({ autoCloseHours: value === NEVER ? null : Number(value) })}>
            <SelectTrigger id={idOf('autoClose')} className={SELECT_WIDTH}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NEVER}>{t('autoClose.never')}</SelectItem>
              {limits.closeHours.map((hours) => (
                <SelectItem key={hours} value={String(hours)}>
                  {hours < HOURS_A_DAY ? t('autoClose.hours', { count: hours }) : t('autoClose.days', { count: hours / HOURS_A_DAY })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        logChannel={
          <ChannelSelect
            id={idOf('logChannel')}
            server={server}
            value={settings.logChannelId}
            none={t('logChannel.none')}
            kinds={POST_CHANNELS}
            blocked={blockedLogChannels}
            seenByEveryone={publicChannels}
            className={SELECT_WIDTH}
            onChange={(logChannelId) => set({ logChannelId })}
          />
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

/** The modmail page while it loads: the same texts, with skeletons of the controls. */
export function ModmailSkeleton() {
  const t = useTranslations('guides.modmail');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout
        idOf={(key) => key}
        toggle={() => <SwitchSkeleton />}
        channel={<SelectSkeleton />}
        pingRoles={<PickerSkeleton />}
        greeting={<Skeleton className={cn('w-full rounded-lg', GREETING_HEIGHT)} />}
        autoClose={<SelectSkeleton />}
        logChannel={<SelectSkeleton />}
      />
    </div>
  );
}
