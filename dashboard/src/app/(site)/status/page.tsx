import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getFormatter, getTranslations } from 'next-intl/server';
import { cache } from 'react';

import { Refresh } from '@/components/site/refresh';
import { PingHistory } from '@/components/status/ping-history';
import { UptimeHistory } from '@/components/status/uptime-history';
import { fetchPublicUsage, fetchStatus, fetchStatusHistory } from '@/lib/bot';
import { pageMetadata } from '@/lib/metadata';
import { statusFormat } from '@/lib/status-format';
import { uptimeOf } from '@/lib/status-history';
import { cn } from 'cn';

const REFRESH_SECONDS = 30;

/** Asked once for the page and what its link shows. Offline, restarting or not connected to Discord yet all look the same from here. */
const getStatus = cache(() => Promise.all([fetchStatus().catch(() => null), fetchStatusHistory(), fetchPublicUsage()]));

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const [t, format, [status, history]] = await Promise.all([getTranslations('pages.status'), getFormatter(), getStatus()]);
  const uptime = history && uptimeOf(history.days);
  const now = [
    status ? t('online') : t('offline'),
    status && status.ping !== null && `${t('ping')}: ${t('pingValue', { ms: status.ping })}`,
    uptime !== null && `${t('history.uptime')}: ${statusFormat(format).percent(uptime)} (${t('history.last90')})`,
  ].filter((part) => typeof part === 'string');
  return pageMetadata({ title: t('title'), description: t('about'), now: now.join(' · '), path: '/status' });
}

export default async function Page() {
  // Asked on every visit, never while building
  await connection();
  const t = await getTranslations('pages.status');
  const format = await getFormatter();
  const [status, history, usage] = await getStatus();
  const facts = status && [
    { label: t('ping'), value: status.ping === null ? t('pingUnknown') : t('pingValue', { ms: status.ping }) },
    { label: t('since'), value: format.relativeTime(new Date(status.since)) },
    { label: t('servers'), value: format.number(status.servers) },
  ];
  return (
    <div className='shell py-12 sm:py-20'>
      <Refresh seconds={REFRESH_SECONDS} />
      <h1 className='font-heading text-4xl leading-tight font-black tracking-tight sm:text-5xl'>{t('title')}</h1>
      <p className='mt-3 max-w-2xl text-lg text-pretty text-muted-foreground'>{t('intro', { seconds: REFRESH_SECONDS })}</p>
      <section className='mt-10 max-w-3xl rounded-2xl border bg-muted/40 p-5 sm:p-6'>
        <h2 className='flex items-center gap-3 font-heading text-2xl font-extrabold'>
          <span aria-hidden className={cn('size-3 rounded-full', status ? 'bg-discord-green' : 'bg-destructive')} />
          {status ? t('online') : t('offline')}
        </h2>
        {facts ? (
          <dl className='mt-5 grid gap-4 sm:grid-cols-3'>
            {facts.map(({ label, value }) => (
              <div key={label}>
                <dt className='text-sm text-muted-foreground'>{label}</dt>
                <dd className='mt-1 font-medium tabular-nums'>{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className='mt-3 text-pretty text-muted-foreground'>{t('offlineText')}</p>
        )}
      </section>
      {usage && usage.since !== null && (
        <section className='mt-6 max-w-3xl rounded-2xl border bg-muted/40 p-5 sm:p-6'>
          <h2 className='font-heading text-2xl font-extrabold'>{t('usage.title')}</h2>
          <p className='mt-1 text-pretty text-muted-foreground'>
            {t('usage.text', { date: format.dateTime(usage.since, { dateStyle: 'long', timeZone: 'UTC' }) })}
          </p>
          <dl className='mt-5 grid grid-cols-2 gap-4'>
            {[
              { label: t('usage.commandsToday'), value: usage.today.commands },
              { label: t('usage.usesToday'), value: usage.today.interactions },
              { label: t('usage.commandsTotal'), value: usage.total.commands },
              { label: t('usage.usesTotal'), value: usage.total.interactions },
            ].map(({ label, value }) => (
              <div key={label}>
                <dt className='text-sm text-muted-foreground'>{label}</dt>
                <dd className='mt-1 font-heading text-2xl font-extrabold tabular-nums'>{format.number(value)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {history && (
        <>
          <section className='mt-6 max-w-3xl rounded-2xl border bg-muted/40 p-5 sm:p-6'>
            <h2 className='font-heading text-2xl font-extrabold'>{t('history.uptime')}</h2>
            <p className='mt-1 text-pretty text-muted-foreground'>{t('history.uptimeText')}</p>
            <UptimeHistory days={history.days} recent={history.recent} />
          </section>
          <section className='mt-6 max-w-3xl rounded-2xl border bg-muted/40 p-5 sm:p-6'>
            <h2 className='font-heading text-2xl font-extrabold'>{t('history.ping')}</h2>
            <p className='mt-1 text-pretty text-muted-foreground'>{t('history.pingText')}</p>
            <PingHistory recent={history.recent} />
          </section>
        </>
      )}
    </div>
  );
}
