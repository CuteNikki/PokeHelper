'use client';

import type { ServerAnswer, SocialAlertsAnswer, SocialAlertSummary } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { PageHeader } from '@/components/page-header';
import { ItemList, ItemListSkeleton, ItemRow } from '@/components/settings/item-list';
import { Section, Setting } from '@/components/settings/section';
import { SwitchSkeleton } from '@/components/settings/skeletons';
import { NewAlertDialog } from '@/components/social-alerts/new-alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useFeatureSwitch } from '@/hooks/use-feature-switch';
import { serverPath } from '@/lib/pages';
import { PLATFORM_ICONS } from '@/lib/social-alerts';

function Layout({ id, toggle, action, children }: { id?: string; toggle: React.ReactNode; action: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('socialAlertsPage');
  return (
    <div className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:py-8'>
      <Section title={t('general')}>
        <Setting id={id} label={t('enabled.label')} hint={t('enabled.hint')}>
          {toggle}
        </Setting>
      </Section>
      <Section title={t('list.title')} hint={t('list.hint')} action={action}>
        {children}
      </Section>
    </div>
  );
}

/** Turns all alerts on or off right away, like the switch on the overview. */
function AlertsSwitch({ id, serverId, enabled }: { id: string; serverId: string; enabled: boolean }) {
  const { isEnabled, isSwitching, turn } = useFeatureSwitch(serverId, 'social-alerts', enabled);
  return <Switch id={id} aria-busy={isSwitching} checked={isEnabled} onCheckedChange={(next) => !isSwitching && turn(next)} />;
}

function AlertRow({ server, alert }: { server: ServerAnswer; alert: SocialAlertSummary }) {
  const t = useTranslations('socialAlertsPage');
  const channel = server.channels.find(({ id }) => id === alert.channelId);
  return (
    <ItemRow
      href={serverPath(server.id, `social-alerts/${alert.id}`)}
      icon={PLATFORM_ICONS[alert.platform]}
      iconLabel={t(`platforms.${alert.platform}`)}
      name={alert.label}
      hint={channel ? t('list.channel', { channel: channel.name }) : t('list.channelGone')}
      state={alert.enabled ? undefined : { tone: 'idle', label: t('list.off') }}
    />
  );
}

interface SocialAlertsPageProps {
  server: ServerAnswer;
  alerts: SocialAlertsAnswer;
  /** Whether the dialog for a new one is open from the start. */
  startNew?: boolean;
}

export function SocialAlertsPage({ server, alerts: answer, startNew }: SocialAlertsPageProps) {
  const t = useTranslations();
  const id = useId();
  const { enabled, alerts, limits } = answer;
  return (
    <>
      <PageHeader title={t('guides.social-alerts.title')} />
      <Layout
        id={id}
        toggle={<AlertsSwitch id={id} serverId={server.id} enabled={enabled} />}
        action={<NewAlertDialog server={server} answer={answer} isFull={alerts.length >= limits.alerts} startOpen={startNew} />}
      >
        <ItemList count={alerts.length} max={limits.alerts} none={t('socialAlertsPage.list.none')}>
          {alerts.map((alert) => (
            <AlertRow key={alert.id} server={server} alert={alert} />
          ))}
        </ItemList>
      </Layout>
    </>
  );
}

export function SocialAlertsSkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.social-alerts.title')} />
      <Layout toggle={<SwitchSkeleton />} action={<Skeleton className='h-8 w-24 shrink-0 rounded-lg' />}>
        <ItemListSkeleton hasState={false} />
      </Layout>
    </div>
  );
}
