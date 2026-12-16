'use client';

import type { ServerAnswer, TicketPanelProblem, TicketPanelSummary, TicketsAnswer } from 'bot/api';
import { LayoutPanelTop } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { createTicketPanel, saveTickets } from '@/app/dashboard/[serverId]/tickets/actions';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ChannelSelect, POST_CHANNELS } from '@/components/settings/channel-select';
import { ItemList, ItemListSkeleton, ItemRow, type Tone } from '@/components/settings/item-list';
import { Section, Setting } from '@/components/settings/section';
import { NewDialog } from '@/components/tickets/new-dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { serverPath } from '@/lib/pages';

interface LayoutProps {
  id?: string;
  toggle: React.ReactNode;
  action: React.ReactNode;
  panels: React.ReactNode;
}

function Layout({ id, toggle, action, panels }: LayoutProps) {
  const t = useTranslations('ticketsPage');
  return (
    <div className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:py-8'>
      <Section title={t('sections.general')}>
        <Setting id={id} label={t('list.enabled.label')} hint={t('list.enabled.hint')}>
          {toggle}
        </Setting>
      </Section>
      <Section title={t('sections.panels')} hint={t('list.hint')} action={action}>
        {panels}
      </Section>
    </div>
  );
}

/** Whether a panel works. One without ticket types isn't broken, only not done yet. */
function toneOf(state: TicketPanelProblem | 'on' | 'off'): Tone {
  if (state === 'on') return 'good';
  return state === 'off' || state === 'noTypes' ? 'idle' : 'bad';
}

function PanelRow({ server, panel, isFeatureOn }: { server: ServerAnswer; panel: TicketPanelSummary; isFeatureOn: boolean }) {
  const t = useTranslations('ticketsPage.list');
  const channel = server.channels.find((entry) => entry.id === panel.channelId);
  const state = panel.problem ?? (isFeatureOn && panel.enabled ? 'on' : 'off');
  return (
    <ItemRow
      href={serverPath(server.id, `tickets/${panel.id}`)}
      icon={LayoutPanelTop}
      name={panel.name}
      hint={t('place', { channel: channel?.name ?? t('deletedChannel'), types: panel.types })}
      state={{ tone: toneOf(state), label: t(`states.${state}`) }}
    />
  );
}

function NewPanel({ server, maxName, isFull }: { server: ServerAnswer; maxName: number; isFull: boolean }) {
  const t = useTranslations('ticketsPage.settings');
  const id = useId();
  const [channelId, setChannelId] = useState<string | null>(null);
  return (
    <NewDialog
      kind='panel'
      maxName={maxName}
      isDisabled={isFull}
      isReady={channelId !== null}
      create={async (name) => (channelId ? createTicketPanel(server.id, { name, channelId }) : null)}
      pathOf={(panelId) => serverPath(server.id, `tickets/${panelId}`)}
    >
      <Field className='gap-1.5'>
        <FieldLabel htmlFor={id}>{t('channelId.label')}</FieldLabel>
        <ChannelSelect id={id} server={server} value={channelId} kinds={POST_CHANNELS} className='w-full' onChange={setChannelId} />
      </Field>
    </NewDialog>
  );
}

export function TicketPanelsPage({ server, tickets }: { server: ServerAnswer; tickets: TicketsAnswer }) {
  const t = useTranslations();
  const id = useId();
  const { answer, settings, change, bar } = useDraft({
    loaded: tickets,
    settingsOf: (loaded) => loaded.settings,
    problemOf: () => null,
    save: (draft) => saveTickets(server.id, draft),
  });
  const { panels, limits } = answer;

  return (
    <>
      <PageHeader title={t('guides.tickets.title')} />
      <Layout
        id={id}
        toggle={<Switch id={id} checked={settings.enabled} onCheckedChange={(enabled) => change(() => ({ enabled }))} />}
        action={<NewPanel server={server} maxName={limits.name} isFull={panels.length >= limits.panels} />}
        panels={
          <ItemList count={panels.length} max={limits.panels} none={t('ticketsPage.list.none')}>
            {panels.map((panel) => (
              <PanelRow key={panel.id} server={server} panel={panel} isFeatureOn={settings.enabled} />
            ))}
          </ItemList>
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

export function TicketPanelsSkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.tickets.title')} />
      <Layout
        toggle={<Skeleton className='h-[1.15rem] w-8 shrink-0 rounded-full' />}
        action={<Skeleton className='h-8 w-28 shrink-0 rounded-lg' />}
        panels={<ItemListSkeleton />}
      />
    </div>
  );
}
