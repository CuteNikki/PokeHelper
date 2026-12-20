'use client';

import type { AlertPlatform, ServerAnswer, SocialAlertSettings, SocialAlertsAnswer } from 'bot/api';
import { ExternalLink, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveSocialAlerts } from '@/app/dashboard/[serverId]/social-alerts/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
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
import { Textarea } from '@/components/ui/textarea';
import { useDraft } from '@/hooks/use-draft';

/** Where alerts can come from, in the order they're offered, like in Discord. */
const ALERT_PLATFORMS: AlertPlatform[] = ['youtube', 'bluesky', 'rss'];

/** The page with its controls, which are skeletons while the settings load, so nothing moves when they come. */
function Layout({ enabled, id, children }: { enabled: React.ReactNode; id?: string; children: React.ReactNode }) {
  const t = useTranslations('socialAlertsPage');
  return (
    <div className={SETTINGS_PAGE}>
      <Section title={t('general')} hint={t('checked')}>
        <Setting id={id} label={t('enabled.label')} hint={t('enabled.hint')}>
          {enabled}
        </Setting>
      </Section>
      {children}
    </div>
  );
}

interface AlertSectionProps {
  entry: SocialAlertSettings;
  server: ServerAnswer;
  answer: SocialAlertsAnswer;
  onChange: (changes: Partial<SocialAlertSettings>) => void;
  onRemove: () => void;
}

/** One alert: what a new one follows, or a link to what a saved one does, and where and how it posts. */
function AlertSection({ entry, server, answer, onChange, onRemove }: AlertSectionProps) {
  const t = useTranslations('socialAlertsPage');
  const id = useId();
  const { defaults, limits, links, blockedChannels } = answer;
  const link = links[entry.id];
  // A message that's still a platform's default follows the platform
  const changePlatform = (platform: AlertPlatform) =>
    onChange({ platform, ...(entry.message === defaults[entry.platform] ? { message: defaults[platform] } : {}) });

  return (
    <Section
      title={entry.isNew ? t('alert.new') : `${t(`platforms.${entry.platform}`)}: ${entry.label}`}
      hint={
        link && (
          <a href={link} target='_blank' rel='noreferrer' className='inline-flex items-center gap-1 underline-offset-4 hover:underline'>
            {t('alert.open')}
            <ExternalLink className='size-3.5' />
          </a>
        )
      }
      action={
        <Button type='button' variant='outline' size='sm' onClick={onRemove}>
          {t('alert.remove')}
        </Button>
      }
    >
      {entry.isNew ? (
        <>
          <Setting id={`${id}-platform`} label={t('alert.platform.label')} hint={t('alert.platform.hint')} wide>
            <Select value={entry.platform} onValueChange={(value) => changePlatform(value as AlertPlatform)}>
              <SelectTrigger id={`${id}-platform`} className={SELECT_WIDTH}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALERT_PLATFORMS.map((platform) => (
                  <SelectItem key={platform} value={platform}>
                    {t(`platforms.${platform}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Setting>
          <Setting id={`${id}-source`} label={t('alert.source.label')} hint={t(`alert.source.hint.${entry.platform}`)} wide>
            <Input
              id={`${id}-source`}
              value={entry.source}
              maxLength={limits.source}
              placeholder={t(`alert.source.placeholder.${entry.platform}`)}
              className={SELECT_WIDTH}
              onChange={(event) => onChange({ source: event.target.value })}
            />
          </Setting>
        </>
      ) : (
        <Setting id={`${id}-enabled`} label={t('alert.enabled.label')} hint={t('alert.enabled.hint')}>
          <Switch id={`${id}-enabled`} checked={entry.enabled} onCheckedChange={(enabled) => onChange({ enabled })} />
        </Setting>
      )}
      <Setting id={`${id}-channel`} label={t('alert.channel.label')} hint={t('alert.channel.hint')} wide>
        <ChannelSelect
          id={`${id}-channel`}
          server={server}
          value={entry.channelId || undefined}
          kinds={POST_CHANNELS}
          blocked={blockedChannels}
          className={SELECT_WIDTH}
          onChange={(channelId) => onChange({ channelId: channelId ?? '' })}
        />
      </Setting>
      <Setting id={`${id}-role`} label={t('alert.role.label')} hint={t('alert.role.hint')} wide>
        <RoleSelect
          id={`${id}-role`}
          server={server}
          value={entry.roleId}
          givable={false}
          className={SELECT_WIDTH}
          onChange={(roleId) => onChange({ roleId })}
        />
      </Setting>
      <Setting id={`${id}-message`} label={t('alert.message.label')} hint={t('alert.message.hint')} wide>
        <Textarea
          id={`${id}-message`}
          value={entry.message}
          maxLength={limits.message}
          placeholder={defaults[entry.platform]}
          onChange={(event) => onChange({ message: event.target.value })}
        />
      </Setting>
    </Section>
  );
}

export function SocialAlertsPage({ server, alerts: loaded }: { server: ServerAnswer; alerts: SocialAlertsAnswer }) {
  const t = useTranslations();
  const tPage = useTranslations('socialAlertsPage');
  const id = useId();
  const { answer, settings, change, bar } = useDraft({
    loaded,
    settingsOf: (from) => from.settings,
    problemOf: ({ alerts }) => {
      if (alerts.some(({ isNew, source }) => isNew && !source.trim())) return tPage('noSource');
      if (alerts.some(({ channelId }) => !channelId)) return tPage('noChannel');
      if (alerts.some(({ message }) => !message.trim())) return tPage('noMessage');
      return null;
    },
    save: (draft, { version }) => saveSocialAlerts(server.id, { settings: draft, version }),
  });
  const { alerts, enabled } = settings;
  const { limits, defaults } = answer;
  const changeAlerts = (update: (list: SocialAlertSettings[]) => SocialAlertSettings[]) => change((before) => ({ ...before, alerts: update(before.alerts) }));
  const add = () =>
    changeAlerts((list) => [
      ...list,
      {
        id: crypto.randomUUID(),
        isNew: true,
        platform: 'youtube',
        source: '',
        label: '',
        channelId: '',
        roleId: null,
        message: defaults.youtube,
        enabled: true,
      },
    ]);

  return (
    <>
      <PageHeader title={t('guides.social-alerts.title')} />
      <Layout id={id} enabled={<Switch id={id} checked={enabled} onCheckedChange={(checked) => change((before) => ({ ...before, enabled: checked }))} />}>
        {alerts.map((entry) => (
          <AlertSection
            key={entry.id}
            entry={entry}
            server={server}
            answer={answer}
            onChange={(changes) => changeAlerts((list) => list.map((other) => (other.id === entry.id ? { ...other, ...changes } : other)))}
            onRemove={() => changeAlerts((list) => list.filter((other) => other.id !== entry.id))}
          />
        ))}
        {alerts.length === 0 && <p className='text-center text-sm text-muted-foreground'>{tPage('none')}</p>}
        <div className='flex items-center gap-2'>
          <Button type='button' variant='outline' disabled={alerts.length >= limits.alerts} onClick={add}>
            <Plus />
            {tPage('add')}
          </Button>
          <Count count={alerts.length} max={limits.alerts} />
        </div>
      </Layout>
      <SaveBar {...bar} />
    </>
  );
}

/** The social alerts page while it loads, with one alert. */
export function SocialAlertsSkeleton() {
  const t = useTranslations('guides.social-alerts');
  return (
    <div aria-busy>
      <PageHeader title={t('title')} />
      <Layout enabled={<SwitchSkeleton />}>
        <Skeleton className='h-138.75 rounded-2xl sm:h-93.25' />
        <Skeleton className='h-8 w-26 rounded-lg' />
      </Layout>
    </div>
  );
}
