'use client';

import type { AdminMember, AdminMembersAnswer, AdminMemberSort, AdminRole } from 'bot/api';
import { cn } from 'cn';
import { ChevronDown, ChevronLeft, ChevronRight, Copy, Search, X } from 'lucide-react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { findMembers } from '@/app/dashboard/admin/[serverId]/actions';
import { useTimeZone } from '@/components/local-time';
import { searchByName } from '@/components/search-select';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Select, SELECT_TRIGGER, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/** The columns: who, since when on the server, since when on Discord, roles, and a button. Where the block is narrow, a row stacks instead. */
const COLUMNS = '@3xl:grid @3xl:grid-cols-[minmax(0,2fr)_7rem_7rem_minmax(0,2fr)_2rem] @3xl:items-center @3xl:gap-4';
const ROW = cn('flex flex-col gap-2 p-3', COLUMNS);
/** How long typing has to pause before it's searched for. */
const SEARCH_DELAY = 300;
/** How many roles a row shows, before the rest are counted, like Discord's list. */
const SHOWN_ROLES = 2;
/** How many page numbers are around the current one, besides the first and last. */
const PAGES_AROUND = 1;
/** How many rows and column titles show while the page loads. */
const LOADING = { rows: 6, columns: 4 };

/** A role's color dot, with a faint ring, so white and black ones still show. */
const DOT = 'size-2.5 shrink-0 rounded-full bg-muted-foreground/40 ring-1 ring-foreground/15 ring-inset';

export const roleColor = (color: number) => (color ? `#${color.toString(16).padStart(6, '0')}` : undefined);

interface Filters {
  query: string;
  /** Roles they all have. */
  roles: string[];
  sort: AdminMemberSort;
  size: number;
}

/** The page numbers to show: the first, the last, and the ones around the current one, with null for a gap. */
function pageNumbers(page: number, pages: number): (number | null)[] {
  const shown = [...new Set([1, ...Array.from({ length: PAGES_AROUND * 2 + 1 }, (_, index) => page - PAGES_AROUND + index), pages])]
    .filter((number) => number >= 1 && number <= pages)
    .sort((a, b) => a - b);
  return shown.flatMap((number, index) => (index > 0 && number - shown[index - 1]! > 1 ? [null, number] : [number]));
}

function When({ time, label }: { time: number | null; label: string }) {
  const format = useFormatter();
  const now = useNow();
  const timeZone = useTimeZone();
  return (
    <span className='text-xs text-muted-foreground @3xl:text-sm @3xl:text-foreground'>
      <span className='@3xl:hidden'>{label} </span>
      {time === null ? (
        '-'
      ) : (
        <time dateTime={new Date(time).toISOString()} title={format.dateTime(time, { dateStyle: 'medium', timeStyle: 'short', timeZone })}>
          {format.relativeTime(time, now)}
        </time>
      )}
    </span>
  );
}

function RoleChip({ role }: { role: AdminRole }) {
  return (
    <span className='flex max-w-full min-w-0 items-center gap-1 rounded-full border px-2 text-xs leading-5'>
      <span
        aria-hidden
        className='size-2 shrink-0 rounded-full bg-muted-foreground/40 ring-1 ring-foreground/15 ring-inset'
        style={{ backgroundColor: roleColor(role.color) }}
      />
      <span className='truncate'>{role.name}</span>
    </span>
  );
}

function Member({ member, roles }: { member: AdminMember; roles: Map<string, AdminRole> }) {
  const t = useTranslations('admin.server');
  const theirs = member.roleIds.flatMap((id) => roles.get(id) ?? []);
  const rest = theirs.slice(SHOWN_ROLES);
  const name = member.nickname ?? member.globalName ?? member.username;

  async function copyId() {
    await navigator.clipboard.writeText(member.id);
    toast.success(t('copiedId'));
  }

  return (
    <li className={cn(ROW, 'relative')}>
      <span className='flex min-w-0 items-center gap-3 pr-10 @3xl:pr-0'>
        {/* eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size */}
        <img src={member.avatar} alt='' className='size-8 shrink-0 rounded-full' />
        <span className='grid min-w-0'>
          <span className='flex min-w-0 items-center gap-1.5'>
            <span className='truncate text-sm font-medium'>{name}</span>
            {member.isBot && (
              <span className='shrink-0 rounded-sm bg-primary px-1 text-[0.625rem] leading-4 font-semibold text-primary-foreground'>{t('bot')}</span>
            )}
          </span>
          <span className='truncate text-xs text-muted-foreground'>{member.username}</span>
        </span>
      </span>
      {/* Where it's narrow both dates are under the name, and in the table each has its column */}
      <span className='flex flex-wrap gap-x-3 pl-11 @3xl:contents'>
        <When time={member.joinedAt} label={t('memberSince')} />
        <When time={member.createdAt} label={t('accountCreated')} />
      </span>
      <span className='flex min-w-0 flex-wrap items-center gap-1 pl-11 empty:hidden @3xl:pl-0 @3xl:empty:flex'>
        {theirs.slice(0, SHOWN_ROLES).map((role) => (
          <RoleChip key={role.id} role={role} />
        ))}
        {rest.length > 0 && (
          <Popover>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <button
                    type='button'
                    aria-label={t('viewAllRoles')}
                    className='rounded-sm px-1 text-xs leading-5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'
                  >
                    {t('moreRoles', { count: rest.length })}
                  </button>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>{t('viewAllRoles')}</TooltipContent>
            </Tooltip>
            <PopoverContent align='start' className='max-h-80 w-56 gap-0 overflow-y-auto p-1'>
              <ul aria-label={t('rolesOf', { name })}>
                {theirs.map((role) => (
                  <li key={role.id} className='flex items-center gap-2 rounded-md px-2 py-1.5 text-sm'>
                    <span aria-hidden className={DOT} style={{ backgroundColor: roleColor(role.color) }} />
                    <span className='truncate'>{role.name}</span>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        )}
      </span>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant='ghost' size='icon-sm' aria-label={t('copyIdOf', { id: member.id })} onClick={copyId} className='absolute top-3 right-3 @3xl:static'>
            <Copy />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('copyIdOf', { id: member.id })}</TooltipContent>
      </Tooltip>
    </li>
  );
}

/** Picks roles members all need, clicking one again to take it out, and stays open for more. */
function RoleFilter({ id, roles, picked, onChange }: { id: string; roles: AdminRole[]; picked: string[]; onChange: (picked: string[]) => void }) {
  const t = useTranslations();
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const chosen = roles.filter((role) => picked.includes(role.id));
  const toggle = (roleId: string) => onChange(picked.includes(roleId) ? picked.filter((entry) => entry !== roleId) : [...picked, roleId]);
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button id={id} type='button' role='combobox' aria-expanded={isOpen} aria-controls={listId} className={cn(SELECT_TRIGGER, 'h-8 w-full sm:w-48')}>
          <span className={cn('flex min-w-0 items-center gap-1.5', chosen.length === 0 && 'text-muted-foreground')}>
            {chosen.length === 1 && <span aria-hidden className={DOT} style={{ backgroundColor: roleColor(chosen[0]!.color) }} />}
            <span className='truncate'>
              {chosen.length === 0 ? t('admin.server.allRoles') : chosen.length === 1 ? chosen[0]!.name : t('admin.server.someRoles', { count: chosen.length })}
            </span>
          </span>
          <ChevronDown className='text-muted-foreground' />
        </button>
      </PopoverTrigger>
      <PopoverContent id={listId} align='end' className='w-72 max-w-(--radix-popover-content-available-width) gap-0 p-0'>
        <Command filter={searchByName}>
          <CommandInput placeholder={t('admin.server.findRole')} aria-label={t('admin.server.findRole')} />
          <CommandList aria-multiselectable>
            <CommandEmpty>{t('pickers.none')}</CommandEmpty>
            {chosen.length > 0 && (
              <CommandGroup>
                <CommandItem value='clear' keywords={[t('admin.server.clearRoles')]} onSelect={() => onChange([])}>
                  <X className='text-muted-foreground' />
                  {t('admin.server.clearRoles')}
                </CommandItem>
              </CommandGroup>
            )}
            <CommandGroup>
              {roles.map((role) => (
                <CommandItem
                  key={role.id}
                  value={role.id}
                  keywords={[role.name]}
                  data-checked={picked.includes(role.id)}
                  aria-selected={picked.includes(role.id)}
                  onSelect={() => toggle(role.id)}
                >
                  <span aria-hidden className={DOT} style={{ backgroundColor: roleColor(role.color) }} />
                  <span className='truncate'>{role.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** A server's members as a table, a page at a time, found by name or ID and by roles, like Discord's own list. */
export function Members({ serverId, first, roles }: { serverId: string; first: AdminMembersAnswer; roles: AdminRole[] }) {
  const t = useTranslations();
  const id = useId();
  const [filters, setFilters] = useState<Filters>({ query: '', roles: [], sort: first.sorts[0]!, size: first.sizes[0]! });
  const [answer, setAnswer] = useState(first);
  const [isLoading, startLoading] = useTransition();
  // Only the latest answer is shown, as an earlier one can come back after a later one
  const latest = useRef(0);
  const byId = new Map(roles.map((role) => [role.id, role]));

  function load(next: Filters, page: number) {
    const ask = ++latest.current;
    startLoading(async () => {
      const result = await findMembers(serverId, { query: next.query.trim(), roles: next.roles, sort: next.sort, size: next.size, page });
      if (ask !== latest.current) return;
      if ('error' in result) toast.error(t(`errors.${result.error}`));
      else setAnswer(result.answer);
    });
  }

  /** Another filter starts again at the first page right away. Typing waits for a pause first. */
  function change(changes: Partial<Filters>) {
    const next = { ...filters, ...changes };
    setFilters(next);
    if (!('query' in changes)) load(next, 1);
  }
  const typed = filters.query;
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => load(filters, 1), SEARCH_DELAY);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Only typing searches again, the other filters load right away
  }, [typed]);

  return (
    <div className='@container grid grid-cols-1 gap-3'>
      <div className='flex flex-wrap gap-2'>
        <InputGroup className='min-w-0 flex-1 basis-56'>
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            value={filters.query}
            onChange={(event) => change({ query: event.target.value })}
            placeholder={t('admin.server.searchMembers')}
            aria-label={t('admin.server.searchMembers')}
          />
        </InputGroup>
        <RoleFilter id={`${id}-roles`} roles={roles} picked={filters.roles} onChange={(picked) => change({ roles: picked })} />
        <Select value={filters.sort} onValueChange={(sort) => change({ sort: sort as AdminMemberSort })}>
          <SelectTrigger aria-label={t('admin.server.sort')} className='w-full sm:w-44'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {answer.sorts.map((sort) => (
              <SelectItem key={sort} value={sort}>
                {t(`admin.server.sorts.${sort}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className={cn('overflow-hidden rounded-xl border transition-opacity', isLoading && 'opacity-60')} aria-busy={isLoading}>
        <div className={cn('hidden border-b px-3 py-2 text-xs font-medium text-muted-foreground', COLUMNS)}>
          <span>{t('admin.server.name')}</span>
          <span>{t('admin.server.memberSince')}</span>
          <span>{t('admin.server.accountCreated')}</span>
          <span>{t('admin.server.roles')}</span>
        </div>
        {answer.members.length > 0 ? (
          <ul className='grid grid-cols-1 divide-y'>
            {answer.members.map((member) => (
              <Member key={member.id} member={member} roles={byId} />
            ))}
          </ul>
        ) : (
          <p className='p-6 text-center text-sm text-muted-foreground'>{t('admin.server.noMembers')}</p>
        )}
      </div>

      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex items-center gap-2 text-sm text-muted-foreground'>
          <Select value={String(filters.size)} onValueChange={(size) => change({ size: Number(size) })}>
            <SelectTrigger aria-label={t('admin.server.perPage')} className='w-20'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {answer.sizes.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className='tabular-nums'>{t('admin.server.ofMembers', { count: answer.total })}</span>
        </div>
        <Pages page={answer.page} pages={answer.pages} disabled={isLoading} onPick={(page) => load(filters, page)} />
      </div>
    </div>
  );
}

function Pages({ page, pages, disabled, onPick }: { page: number; pages: number; disabled: boolean; onPick: (page: number) => void }) {
  const t = useTranslations('admin.server');
  return (
    <nav aria-label={t('pages')} className='flex items-center gap-1'>
      <Button variant='ghost' size='icon-sm' aria-label={t('previous')} disabled={disabled || page <= 1} onClick={() => onPick(page - 1)}>
        <ChevronLeft />
      </Button>
      {pageNumbers(page, pages).map((number, index) =>
        number === null ? (
          <span key={`gap-${index}`} aria-hidden className='w-6 text-center text-sm text-muted-foreground'>
            …
          </span>
        ) : (
          <Button
            key={number}
            variant={number === page ? 'secondary' : 'ghost'}
            size='icon-sm'
            aria-current={number === page ? 'page' : undefined}
            disabled={disabled}
            onClick={() => onPick(number)}
            className='tabular-nums'
          >
            {number}
          </Button>
        ),
      )}
      <Button variant='ghost' size='icon-sm' aria-label={t('next')} disabled={disabled || page >= pages} onClick={() => onPick(page + 1)}>
        <ChevronRight />
      </Button>
    </nav>
  );
}

export function MembersSkeleton() {
  return (
    <div className='@container grid grid-cols-1 gap-3'>
      <div className='flex flex-wrap gap-2'>
        <Skeleton className='h-8 min-w-0 flex-1 basis-56 rounded-lg' />
        <Skeleton className='h-8 w-full rounded-lg sm:w-48' />
        <Skeleton className='h-8 w-full rounded-lg sm:w-44' />
      </div>
      <div className='overflow-hidden rounded-xl border'>
        <div className={cn('hidden border-b px-3 py-2', COLUMNS)}>
          {Array.from({ length: LOADING.columns }, (_, index) => (
            <span key={index} className='flex h-4 items-center'>
              <Skeleton className='h-3 w-16' />
            </span>
          ))}
        </div>
        <ul className='grid grid-cols-1 divide-y'>
          {Array.from({ length: LOADING.rows }, (_, index) => (
            <li key={index} className={ROW}>
              <span className='flex items-center gap-3'>
                <Skeleton className='size-8 shrink-0 rounded-full' />
                <span className='grid'>
                  <span className='flex h-5 items-center'>
                    <Skeleton className='h-4 w-28' />
                  </span>
                  <span className='flex h-4 items-center'>
                    <Skeleton className='h-3 w-20' />
                  </span>
                </span>
              </span>
              <span className='flex gap-3 pl-11 @3xl:contents'>
                <span className='flex h-4 items-center @3xl:h-5'>
                  <Skeleton className='h-3 w-16' />
                </span>
                <span className='flex h-4 items-center @3xl:h-5'>
                  <Skeleton className='h-3 w-16' />
                </span>
              </span>
              <span className='flex h-5 items-center pl-11 @3xl:pl-0'>
                <Skeleton className='h-4 w-24 rounded-full' />
              </span>
              <Skeleton className='hidden size-7 @3xl:block' />
            </li>
          ))}
        </ul>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Skeleton className='h-8 w-44 rounded-lg' />
        <Skeleton className='h-7 w-40 rounded-lg' />
      </div>
    </div>
  );
}
