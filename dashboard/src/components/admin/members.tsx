'use client';

import type { AdminMember, AdminMembersAnswer, AdminRole } from 'bot/api';
import { cn } from 'cn';
import { Search } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { findMembers } from '@/app/dashboard/admin/[serverId]/actions';
import { useTimeZone } from '@/components/local-time';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Skeleton } from '@/components/ui/skeleton';

const LIST = 'grid grid-cols-1 divide-y overflow-hidden rounded-xl border';
const ROW = 'flex items-start gap-3 p-3';
/** How long typing has to pause before it's searched for, so not every letter asks Discord. */
const SEARCH_DELAY = 300;
/** How many roles a member shows, before the rest are counted. */
const SHOWN_ROLES = 5;
/** How many rows show while the page loads. */
const LOADING_ROWS = 4;

export const roleColor = (color: number) => (color ? `#${color.toString(16).padStart(6, '0')}` : undefined);

function Member({ member, roles }: { member: AdminMember; roles: Map<string, AdminRole> }) {
  const t = useTranslations('admin.server');
  const format = useFormatter();
  const timeZone = useTimeZone();
  const theirs = member.roleIds.flatMap((id) => roles.get(id) ?? []);
  return (
    <li className={ROW}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
      <img src={member.avatar} alt='' className='size-8 shrink-0 rounded-full' />
      <span className='grid min-w-0 flex-1'>
        <span className='flex min-w-0 items-center gap-1.5'>
          <span className='truncate text-sm font-medium'>{member.nickname ?? member.globalName ?? member.username}</span>
          {member.isBot && (
            <span className='shrink-0 rounded-sm bg-primary px-1 text-[0.625rem] leading-4 font-semibold text-primary-foreground'>{t('bot')}</span>
          )}
        </span>
        <span className='truncate text-xs text-muted-foreground'>@{member.username}</span>
        <span className='truncate text-xs text-muted-foreground tabular-nums'>{member.id}</span>
        {member.joinedAt && (
          <span className='truncate text-xs text-muted-foreground'>
            {t('memberJoined', { date: format.dateTime(member.joinedAt, { dateStyle: 'medium', timeZone }) })}
          </span>
        )}
        {theirs.length > 0 && (
          <span className='mt-1.5 flex flex-wrap gap-1'>
            {theirs.slice(0, SHOWN_ROLES).map((role) => (
              <span key={role.id} className='flex max-w-full items-center gap-1 rounded-full border px-2 text-xs leading-5'>
                <span aria-hidden className='size-2 shrink-0 rounded-full bg-muted-foreground/40' style={{ backgroundColor: roleColor(role.color) }} />
                <span className='truncate'>{role.name}</span>
              </span>
            ))}
            {theirs.length > SHOWN_ROLES && (
              <span className='px-1 text-xs leading-5 text-muted-foreground'>{t('moreRoles', { count: theirs.length - SHOWN_ROLES })}</span>
            )}
          </span>
        )}
      </span>
    </li>
  );
}

/** A server's members, a page at a time from Discord, or the ones a search finds. */
export function Members({ serverId, first, roles }: { serverId: string; first: AdminMembersAnswer; roles: AdminRole[] }) {
  const t = useTranslations();
  const [search, setSearch] = useState('');
  const [answer, setAnswer] = useState(first);
  const [isLoading, startLoading] = useTransition();
  // Only the latest answer is shown, as an earlier search can come back after a later one
  const latest = useRef(0);
  const byId = new Map(roles.map((role) => [role.id, role]));

  async function load(options: { query?: string; after?: string }, add: boolean) {
    const ask = ++latest.current;
    const result = await findMembers(serverId, options);
    if (ask !== latest.current) return;
    if ('error' in result) {
      toast.error(t(`errors.${result.error}`));
      return;
    }
    setAnswer((shown) => (add ? { members: [...shown.members, ...result.answer.members], next: result.answer.next } : result.answer));
  }

  const query = search.trim();
  function change(text: string) {
    setSearch(text);
    if (text.trim()) return;
    // Back to the first page, which came with the page
    latest.current++;
    setAnswer(first);
  }
  useEffect(() => {
    if (!query) return;
    const timer = setTimeout(() => startLoading(() => load({ query }, false)), SEARCH_DELAY);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Only typing searches again
  }, [query]);

  return (
    <div className='grid grid-cols-1 gap-3'>
      <InputGroup>
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          value={search}
          onChange={(event) => change(event.target.value)}
          placeholder={t('admin.server.searchMembers')}
          aria-label={t('admin.server.searchMembers')}
        />
      </InputGroup>
      {answer.members.length > 0 ? (
        <ul className={cn(LIST, 'transition-opacity', isLoading && 'opacity-60')} aria-busy={isLoading}>
          {answer.members.map((member) => (
            <Member key={member.id} member={member} roles={byId} />
          ))}
        </ul>
      ) : (
        <p className='rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground'>{t('admin.server.noMembers')}</p>
      )}
      {answer.next && !query && (
        <Button variant='outline' className='justify-self-center' disabled={isLoading} onClick={() => startLoading(() => load({ after: answer.next! }, true))}>
          {t('admin.server.loadMore')}
        </Button>
      )}
    </div>
  );
}

export function MembersSkeleton() {
  return (
    <div className='grid grid-cols-1 gap-3'>
      <Skeleton className='h-9 rounded-md' />
      <ul className={LIST}>
        {Array.from({ length: LOADING_ROWS }, (_, index) => (
          <li key={index} className={ROW}>
            <Skeleton className='size-8 shrink-0 rounded-full' />
            <span className='grid flex-1'>
              <span className='flex h-5 items-center'>
                <Skeleton className='h-4 w-32' />
              </span>
              <span className='flex h-4 items-center'>
                <Skeleton className='h-3 w-20' />
              </span>
              <span className='flex h-4 items-center'>
                <Skeleton className='h-3 w-36' />
              </span>
              <span className='flex h-4 items-center'>
                <Skeleton className='h-3 w-28' />
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
