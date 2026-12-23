'use client';

import type { MyBlacklistAnswer, MyBlacklistEntry } from 'bot/api';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { findMyBlacklist, sendAppeal } from '@/app/appeal/actions';
import { useTimeZone } from '@/components/local-time';
import { ServerIcon } from '@/components/server-icon';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import type { DiscordServer } from '@/lib/discord';

/** What someone wrote, with what it is above. */
function Quote({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='grid w-full gap-1 rounded-xl border bg-muted/40 p-4 text-left text-sm'>
      <p className='text-muted-foreground'>{label}</p>
      <p className='text-wrap wrap-anywhere whitespace-pre-wrap'>{children}</p>
    </div>
  );
}

/** Writing an appeal, which can be done once. */
function AppealForm({ max, isServer, onSend }: { max: number; isServer: boolean; onSend: (text: string) => Promise<void> }) {
  const t = useTranslations('appeal');
  const id = useId();
  const [text, setText] = useState('');
  const [isSending, startSending] = useTransition();
  const isReady = text.trim() !== '';

  function send(event: React.FormEvent) {
    event.preventDefault();
    if (isReady) startSending(() => onSend(text));
  }

  return (
    <form className='grid w-full gap-4 text-left' onSubmit={send}>
      <Field className='gap-1.5'>
        <FieldLabel htmlFor={id}>{t(isServer ? 'serverLabel' : 'label')}</FieldLabel>
        <Textarea id={id} value={text} maxLength={max} className='max-h-60 min-h-28' onChange={(event) => setText(event.target.value)} />
        <p className='flex justify-between gap-4 text-xs text-muted-foreground'>
          <span>{t(isServer ? 'serverOnce' : 'once')}</span>
          <span className='shrink-0 tabular-nums'>{t('count', { count: text.length, max })}</span>
        </p>
      </Field>
      <Button type='submit' className='h-11 rounded-xl px-6 text-base' disabled={isSending || !isReady}>
        {t('send')}
      </Button>
    </form>
  );
}

interface AppealProps {
  entry: MyBlacklistEntry;
  /** The server it's about, or none for themselves. */
  server?: DiscordServer;
  max: number;
  onSend: (text: string) => Promise<void>;
}

/** Why and until when they or a server is on the blacklist, and the appeal: a field for it, or how it went. */
function Appeal({ entry: { reason, expiresAt, appeal, accepted }, server, max, onSend }: AppealProps) {
  const t = useTranslations('appeal');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const isServer = server !== undefined;
  const title = server && (
    <h2 className='flex max-w-full items-center gap-3 font-heading text-xl font-extrabold'>
      <ServerIcon name={server.name} icon={server.icon} className='size-9 shrink-0 rounded-lg text-sm' />
      <span className='min-w-0 truncate'>{server.name}</span>
    </h2>
  );

  if (accepted) {
    return (
      <>
        {title}
        <p className='text-muted-foreground'>{t(isServer ? 'serverAccepted' : 'accepted')}</p>
        {accepted.answer && <Quote label={t('answer')}>{accepted.answer}</Quote>}
      </>
    );
  }

  return (
    <>
      {title}
      <p className='text-muted-foreground'>
        {expiresAt === null
          ? t(isServer ? 'serverForGood' : 'forGood')
          : t(isServer ? 'serverUntil' : 'until', { time: format.dateTime(expiresAt, { dateStyle: 'medium', timeStyle: 'short', timeZone }) })}
      </p>
      <Quote label={t('reason')}>{reason ?? t('noReason')}</Quote>
      {appeal ? (
        <>
          {appeal.text && <Quote label={t(isServer ? 'servers' : 'yours')}>{appeal.text}</Quote>}
          {appeal.answer && <Quote label={t('answer')}>{appeal.answer}</Quote>}
          <p role='status' className='font-medium'>
            {t(appeal.deniedAt === null ? 'waiting' : 'denied')}
          </p>
        </>
      ) : (
        <AppealForm max={max} isServer={isServer} onSend={onSend} />
      )}
    </>
  );
}

/** Their own entry and the ones of the servers they manage, below each other. Mostly it's one of them. */
export function Appeals({ blacklist, servers }: { blacklist: MyBlacklistAnswer; servers: DiscordServer[] }) {
  const t = useTranslations('appeal');
  const [answer, setAnswer] = useState(blacklist);

  async function send(serverId: string | null, text: string) {
    const result = await sendAppeal({ serverId, text }).catch(() => ({ error: 'unavailable' }) as const);
    if ('answer' in result) return setAnswer(result.answer);
    toast.error(t(result.error === 'gone' ? 'gone' : 'failed'));
    // It ran out, or was sent from another tab or by someone else
    const now = result.error === 'gone' ? await findMyBlacklist().catch(() => null) : null;
    if (now && 'answer' in now) setAnswer(now.answer);
  }

  const shown = [
    ...(answer.mine ? [{ key: 'mine', entry: answer.mine, server: undefined }] : []),
    ...answer.servers.map((entry) => ({
      key: entry.id,
      entry,
      server: servers.find((server) => server.id === entry.id) ?? { id: entry.id, name: entry.id, icon: null },
    })),
  ];
  if (shown.length === 0) return <p className='text-muted-foreground'>{t('notOn')}</p>;
  return shown.map(({ key, entry, server }) => (
    <section key={key} className='flex w-full flex-col items-center gap-5 not-first-of-type:border-t not-first-of-type:pt-6'>
      <Appeal entry={entry} server={server} max={answer.maxAppeal} onSend={(text) => send(server?.id ?? null, text)} />
    </section>
  ));
}
