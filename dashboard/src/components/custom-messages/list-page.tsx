'use client';

import type { CustomMessagesAnswer, CustomMessageStatus, CustomMessageSummary, ServerAnswer } from 'bot/api';
import { MessageSquareText } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { NewMessageDialog } from '@/components/custom-messages/new-message-dialog';
import { PageHeader } from '@/components/page-header';
import { ItemList, ItemListSkeleton, ItemRow, type Tone } from '@/components/settings/item-list';
import { Section } from '@/components/settings/section';
import { Skeleton } from '@/components/ui/skeleton';
import { serverPath } from '@/lib/pages';

function Layout({ action, children }: { action: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations('customMessagesPage.list');
  return (
    <div className='mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:py-8'>
      <Section title={t('title')} hint={t('hint')} action={action}>
        {children}
      </Section>
    </div>
  );
}

const TONES: Record<CustomMessageStatus['state'] | NonNullable<CustomMessageStatus['problem']>, Tone> = {
  draft: 'idle',
  posted: 'good',
  changed: 'open',
  gone: 'bad',
  channelGone: 'bad',
  permissions: 'bad',
};

function MessageRow({ server, message }: { server: ServerAnswer; message: CustomMessageSummary }) {
  const t = useTranslations('customMessagesPage.list');
  const channel = server.channels.find((entry) => entry.id === message.channelId);
  const state = message.problem ?? message.state;
  return (
    <ItemRow
      href={serverPath(server.id, `custom-messages/${message.id}`)}
      icon={MessageSquareText}
      name={message.name}
      hint={message.channelId ? `#${channel?.name ?? t('deletedChannel')}` : t('buttonsOnly')}
      state={{ tone: TONES[state], label: t(`states.${state}`) }}
    />
  );
}

interface CustomMessagesPageProps {
  server: ServerAnswer;
  customMessages: CustomMessagesAnswer;
  /** Whether the dialog for a new one is open from the start. */
  startNew?: boolean;
}

export function CustomMessagesPage({ server, customMessages: { messages, limits }, startNew }: CustomMessagesPageProps) {
  const t = useTranslations();
  return (
    <>
      <PageHeader title={t('guides.custom-messages.title')} />
      <Layout action={<NewMessageDialog server={server} maxName={limits.name} isFull={messages.length >= limits.messages} startOpen={startNew} />}>
        <ItemList count={messages.length} max={limits.messages} none={t('customMessagesPage.list.none')}>
          {messages.map((message) => (
            <MessageRow key={message.id} server={server} message={message} />
          ))}
        </ItemList>
      </Layout>
    </>
  );
}

export function CustomMessagesSkeleton() {
  const t = useTranslations();
  return (
    <div aria-busy>
      <PageHeader title={t('guides.custom-messages.title')} />
      <Layout action={<Skeleton className='h-8 w-32 shrink-0 rounded-lg' />}>
        <ItemListSkeleton />
      </Layout>
    </div>
  );
}
