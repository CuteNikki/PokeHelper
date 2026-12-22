'use client';

import type { AdminServerSummary, AdminServersAnswer } from 'bot/api';
import { ChevronRight, Search } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';

import { useTimeZone } from '@/components/local-time';
import { PageHeader } from '@/components/page-header';
import { ServerIcon } from '@/components/server-icon';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLeaving } from '@/components/unsaved-provider';
import { adminPath } from '@/lib/pages';

const LIST = 'grid grid-cols-1 divide-y overflow-hidden rounded-xl border';
const ROW = 'flex items-center gap-3 p-3';

const SORTS = ['members', 'joined', 'name'] as const;
type Sort = (typeof SORTS)[number];
const ORDERS: Record<Sort, (a: AdminServerSummary, b: AdminServerSummary) => number> = {
  members: (a, b) => b.members - a.members,
  joined: (a, b) => b.joinedAt - a.joinedAt,
  name: (a, b) => a.name.localeCompare(b.name, 'en'),
};

/** How many rows the list shows while it loads. */
const LOADING_ROWS = 6;

function Layout({ stats, tools, list }: { stats: React.ReactNode; tools: React.ReactNode; list: React.ReactNode }) {
  const t = useTranslations('admin');
  return (
    <>
      <PageHeader title={t('servers.title')} />
      <div className={SETTINGS_PAGE}>
        <dl className='grid grid-cols-2 gap-3'>{stats}</dl>
        <div className='flex flex-wrap gap-2'>{tools}</div>
        {list}
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className='rounded-2xl border bg-muted/40 p-4'>
      <dt className='text-sm text-muted-foreground'>{label}</dt>
      <dd className='flex h-8 items-center font-heading text-2xl font-extrabold tabular-nums'>{value}</dd>
    </div>
  );
}

function ServerRow({ server }: { server: AdminServerSummary }) {
  const t = useTranslations('admin');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const { leaveLink } = useLeaving();
  return (
    <li>
      <a
        href={adminPath(server.id)}
        onClick={leaveLink}
        className={`${ROW} transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset`}
      >
        <ServerIcon name={server.name} icon={server.icon} />
        <span className='grid min-w-0 flex-1'>
          <span className='truncate text-sm font-medium'>{server.name}</span>
          <span className='truncate text-xs text-muted-foreground'>
            {t('servers.hint', { owner: server.ownerName ?? server.ownerId, joined: format.dateTime(server.joinedAt, { dateStyle: 'medium', timeZone }) })}
          </span>
        </span>
        <span className='shrink-0 text-xs text-muted-foreground tabular-nums'>{format.number(server.members)}</span>
        <ChevronRight className='size-4 shrink-0 text-muted-foreground' />
      </a>
    </li>
  );
}

/** Every server the bot is on, to look into one. */
export function AdminServersPage({ answer }: { answer: AdminServersAnswer }) {
  const t = useTranslations('admin');
  const format = useFormatter();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('members');

  const query = search.trim().toLowerCase();
  const shown = answer.servers
    .filter((server) => !query || [server.name, server.id, server.ownerName ?? '', server.ownerId].some((text) => text.toLowerCase().includes(query)))
    .toSorted(ORDERS[sort]);
  const members = answer.servers.reduce((sum, server) => sum + server.members, 0);

  return (
    <Layout
      stats={
        <>
          <Stat label={t('servers.count')} value={format.number(answer.servers.length)} />
          <Stat label={t('servers.members')} value={format.number(members)} />
        </>
      }
      tools={
        <>
          <InputGroup className='min-w-0 flex-1 basis-48'>
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('servers.search')}
              aria-label={t('servers.search')}
            />
          </InputGroup>
          <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
            <SelectTrigger aria-label={t('servers.sort')} className='w-full sm:w-44'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((entry) => (
                <SelectItem key={entry} value={entry}>
                  {t(`servers.sorts.${entry}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
      list={
        shown.length > 0 ? (
          <ul className={LIST}>
            {shown.map((server) => (
              <ServerRow key={server.id} server={server} />
            ))}
          </ul>
        ) : (
          <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>{t('servers.none')}</p>
        )
      }
    />
  );
}

export function AdminServersSkeleton() {
  const t = useTranslations('admin');
  return (
    <Layout
      stats={
        <>
          <Stat label={t('servers.count')} value={<Skeleton className='h-6 w-12' />} />
          <Stat label={t('servers.members')} value={<Skeleton className='h-6 w-20' />} />
        </>
      }
      tools={
        <>
          <Skeleton className='h-8 min-w-0 flex-1 basis-48 rounded-lg' />
          <Skeleton className='h-8 w-full rounded-lg sm:w-44' />
        </>
      }
      list={
        <ul className={LIST}>
          {Array.from({ length: LOADING_ROWS }, (_, index) => (
            <li key={index} className={ROW}>
              <Skeleton className='size-8 shrink-0 rounded-lg' />
              <span className='grid flex-1'>
                <span className='flex h-5 items-center'>
                  <Skeleton className='h-4 w-36' />
                </span>
                <span className='flex h-4 items-center'>
                  <Skeleton className='h-3 w-48' />
                </span>
              </span>
              <Skeleton className='h-3 w-10' />
              <ChevronRight className='size-4 shrink-0 text-muted-foreground' />
            </li>
          ))}
        </ul>
      }
    />
  );
}
