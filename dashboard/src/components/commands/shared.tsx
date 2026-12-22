'use client';

import type { CasePerson, CommandInfo, CommandOverwrite, CommandsAnswer, CommandTargetType, ServerAnswer } from 'bot/api';
import { Check, Hash, Plus, Trash2, Users, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';

import { findMembers } from '@/app/dashboard/[serverId]/commands/actions';
import { IconButton } from '@/components/editor/icon-button';
import { Count } from '@/components/settings/target-list';
import { TargetName, TargetPicker, useTargetText } from '@/components/settings/targets';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { usePermissionName } from '@/hooks/use-permission-name';

/** How long typing pauses before a member search is sent. */
const SEARCH_DELAY = 300;

/** A note above what it's about, like why something can't be changed. */
export function Note({ children }: { children: React.ReactNode }) {
  return <div className='flex flex-wrap items-center gap-3 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground'>{children}</div>;
}

/** Why the permissions can't be changed, if they can't: a login from before it was asked for, or a permission Discord needs. */
export function AccessNote({ canChange, canManageRoles, returnTo }: { canChange: boolean; canManageRoles: boolean; returnTo: string }) {
  const t = useTranslations('commandsPage.access');
  if (!canChange) {
    return (
      <Note>
        <p className='min-w-48 flex-1'>{t('loginAgain')}</p>
        <Button size='sm' asChild>
          <a href={`/api/auth/login?${new URLSearchParams({ returnTo })}`}>{t('loginButton')}</a>
        </Button>
      </Note>
    );
  }
  if (!canManageRoles) {
    return (
      <Note>
        <p>{t('manageRoles')}</p>
      </Note>
    );
  }
  return null;
}

/** Who can use a command while nothing says otherwise, from the permissions it needs. */
export function useDefaultText() {
  const t = useTranslations('commandsPage.defaults');
  const permissionName = usePermissionName();
  return ({ defaultPermissions }: CommandInfo) => {
    if (defaultPermissions === null) return t('everyone');
    if (defaultPermissions.length === 0 || defaultPermissions.includes('Administrator')) return t('admins');
    return t('needs', { permissions: defaultPermissions.map(permissionName).join(', ') });
  };
}

/** Someone with their picture and name, or their ID alone while Discord doesn't know them. */
function Person({ person, id }: { person: CasePerson | undefined; id: string }) {
  return (
    <span className='flex min-w-0 items-center gap-2'>
      {person ? (
        // eslint-disable-next-line @next/next/no-img-element -- Discord already has it in this size
        <img src={person.avatar} alt='' className='size-5 shrink-0 rounded-full' />
      ) : (
        <span className='size-5 shrink-0 rounded-full bg-muted' />
      )}
      <span className='truncate'>{person ? person.name : id}</span>
      {person && <span className='truncate text-xs text-muted-foreground max-sm:hidden'>@{person.username}</span>}
    </span>
  );
}

function Special({ icon: Icon, name }: { icon: typeof Hash; name: string }) {
  return (
    <span className='flex min-w-0 items-center gap-2'>
      <Icon className='size-4 shrink-0 text-muted-foreground' />
      <span className='truncate'>{name}</span>
    </span>
  );
}

interface MemberPickerProps {
  serverId: string;
  picked: string[];
  isFull: boolean;
  onToggle: (person: CasePerson) => void;
}

/** A button that opens a search for the server's members, by the start of their name or their ID. */
function MemberPicker({ serverId, picked, isFull, onToggle }: MemberPickerProps) {
  const t = useTranslations();
  const [text, setText] = useState('');
  const [results, setResults] = useState<CasePerson[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isSearching, startSearching] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  function search(next: string) {
    setText(next);
    setFailure(null);
    clearTimeout(timer.current);
    const asked = ++latest.current;
    if (!next.trim()) return setResults(null);
    timer.current = setTimeout(
      () =>
        startSearching(async () => {
          const result = await findMembers(serverId, next);
          // An older search that answers late doesn't replace a newer one
          if (asked !== latest.current) return;
          if ('error' in result) {
            setResults(null);
            return setFailure(t(`errors.${result.error}`));
          }
          setResults(result.answer.members);
        }),
      SEARCH_DELAY,
    );
  }

  function emptyText() {
    if (!text.trim()) return t('commandsPage.editor.typeName');
    if (failure) return failure;
    return isSearching || results === null ? t('commandsPage.editor.searching') : t('pickers.none');
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type='button' variant='outline' size='sm' className='w-fit'>
          <Plus />
          {t('commandsPage.editor.addMember')}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('commandsPage.editor.addMember')} align='start' className='w-72 gap-0 p-0'>
        <Command shouldFilter={false}>
          <CommandInput placeholder={t('commandsPage.editor.searchMember')} value={text} onValueChange={search} />
          <CommandEmpty>{emptyText()}</CommandEmpty>
          <CommandList>
            {text.trim() && results && results.length > 0 && (
              <CommandGroup>
                {results.map((person) => (
                  <CommandItem
                    key={person.id}
                    value={person.id}
                    data-checked={picked.includes(person.id)}
                    disabled={isFull && !picked.includes(person.id)}
                    onSelect={() => onToggle(person)}
                  >
                    <Person person={person} id={person.id} />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

interface RowProps {
  name: React.ReactNode;
  /** Its name as a text, for screen readers. */
  text: string;
  allow: boolean;
  onAllow: (allow: boolean) => void;
  onRemove: () => void;
}

function Row({ name, text, allow, onAllow, onRemove }: RowProps) {
  const t = useTranslations('commandsPage.editor');
  const pickers = useTranslations('pickers');
  const choice = (value: 'allow' | 'deny', Icon: typeof Check, className: string) => (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Styled by whether it's checked, as the tooltip puts its own state on it */}
        <ToggleGroupItem value={value} aria-label={t(value)} className={className}>
          <Icon />
        </ToggleGroupItem>
      </TooltipTrigger>
      <TooltipContent>{t(value)}</TooltipContent>
    </Tooltip>
  );
  return (
    // On phones the name has a line of its own, as it would be cut off after a few letters beside the buttons
    <li className='flex items-center gap-2 py-2 pr-2 pl-3 text-sm max-sm:flex-wrap max-sm:justify-between'>
      <span className='min-w-0 max-sm:w-full sm:flex-1'>{name}</span>
      <ToggleGroup type='single' variant='outline' size='sm' value={allow ? 'allow' : 'deny'} onValueChange={(value) => value && onAllow(value === 'allow')}>
        {choice('allow', Check, 'aria-checked:bg-muted aria-checked:text-added')}
        {choice('deny', X, 'aria-checked:bg-muted aria-checked:text-destructive')}
      </ToggleGroup>
      <IconButton icon={Trash2} label={pickers('removeNamed', { name: text })} onClick={onRemove} />
    </li>
  );
}

function Group({ title, none, children, actions }: { title: string; none: string; children: React.ReactNode[]; actions: React.ReactNode }) {
  return (
    <div className='grid grid-cols-1 gap-2'>
      <h3 className='text-sm font-medium'>{title}</h3>
      {children.length > 0 ? (
        <ul className='grid grid-cols-1 divide-y rounded-xl border'>{children}</ul>
      ) : (
        <p className='rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground'>{none}</p>
      )}
      <div className='flex flex-wrap items-center gap-2'>{actions}</div>
    </div>
  );
}

interface EditorProps {
  server: ServerAnswer;
  answer: CommandsAnswer;
  overwrites: CommandOverwrite[];
  disabled: boolean;
  onChange: (overwrites: CommandOverwrite[]) => void;
}

/** Who may use a command, or all of them, like in Discord: roles and members, and channels, each allowed or not. */
export function OverwriteEditor({ server, answer, overwrites, disabled, onChange }: EditorProps) {
  const t = useTranslations('commandsPage.editor');
  // Members found by searching, whose names aren't in what the bot answered yet
  const [found, setFound] = useState<CasePerson[]>([]);
  const people = [...answer.people, ...found];
  const picked = overwrites.map((entry) => entry.id);
  const isFull = overwrites.length >= answer.limit;

  const toggle = (type: CommandTargetType) => (id: string) =>
    onChange(picked.includes(id) ? overwrites.filter((entry) => entry.id !== id) : [...overwrites, { id, type, allow: true }]);
  const row = (entry: CommandOverwrite, name: React.ReactNode) => (
    <Row
      key={entry.id}
      name={name}
      text={textOf(entry)}
      allow={entry.allow}
      onAllow={(allow) => onChange(overwrites.map((other) => (other.id === entry.id ? { ...other, allow } : other)))}
      onRemove={() => onChange(overwrites.filter((other) => other.id !== entry.id))}
    />
  );

  const roleText = useTargetText('role', server);
  const channelText = useTargetText('channel', server);
  const textOf = (entry: CommandOverwrite) => {
    if (entry.type === 'user') return people.find((person) => person.id === entry.id)?.name ?? entry.id;
    if (entry.id === answer.everyoneId) return '@everyone';
    if (entry.id === answer.allChannelsId) return t('allChannels');
    return entry.type === 'role' ? roleText(entry.id) : channelText(entry.id);
  };

  const everyone = <Special icon={Users} name='@everyone' />;
  const allChannels = <Special icon={Hash} name={t('allChannels')} />;
  const nameOf = (entry: CommandOverwrite) => {
    if (entry.type === 'user') return <Person person={people.find((person) => person.id === entry.id)} id={entry.id} />;
    if (entry.id === answer.everyoneId) return everyone;
    if (entry.id === answer.allChannelsId) return allChannels;
    return <TargetName kind={entry.type} id={entry.id} server={server} />;
  };

  return (
    // Turned off all at once, pickers and buttons too, for who can't change it
    <fieldset disabled={disabled} className='grid min-w-0 grid-cols-1 gap-6'>
      <Group
        title={t('members')}
        none={t('noMembers')}
        actions={
          <>
            <TargetPicker
              kind='role'
              server={server}
              picked={picked}
              max={answer.limit}
              special={[{ id: answer.everyoneId, name: '@everyone', label: everyone }]}
              onToggle={toggle('role')}
            />
            <MemberPicker
              serverId={server.id}
              picked={picked}
              isFull={isFull}
              onToggle={(person) => {
                setFound((list) => [...list.filter((other) => other.id !== person.id), person]);
                toggle('user')(person.id);
              }}
            />
          </>
        }
      >
        {overwrites.filter((entry) => entry.type !== 'channel').map((entry) => row(entry, nameOf(entry)))}
      </Group>
      <Group
        title={t('channels')}
        none={t('noChannels')}
        actions={
          <>
            <TargetPicker
              kind='channel'
              server={server}
              picked={picked}
              max={answer.limit}
              everyChannel
              special={[{ id: answer.allChannelsId, name: t('allChannels'), label: allChannels }]}
              onToggle={toggle('channel')}
            />
            <Count count={overwrites.length} max={answer.limit} />
          </>
        }
      >
        {overwrites.filter((entry) => entry.type === 'channel').map((entry) => row(entry, nameOf(entry)))}
      </Group>
    </fieldset>
  );
}

function GroupSkeleton({ title, buttons }: { title: string; buttons: string[] }) {
  return (
    <div className='grid grid-cols-1 gap-2'>
      <h3 className='text-sm font-medium'>{title}</h3>
      <div className='flex h-[calc(--spacing(10)+1lh)] items-center justify-center rounded-xl border border-dashed'>
        <Skeleton className='h-4 w-40' />
      </div>
      <div className='flex flex-wrap items-center gap-2'>
        {buttons.map((label) => (
          <Button key={label} type='button' variant='outline' size='sm' className='w-fit' disabled>
            <Plus />
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** The editor while the page loads, with its buttons turned off. */
export function OverwriteEditorSkeleton() {
  const t = useTranslations();
  return (
    <div className='grid grid-cols-1 gap-6'>
      <GroupSkeleton title={t('commandsPage.editor.members')} buttons={[t('pickers.addRole'), t('commandsPage.editor.addMember')]} />
      <GroupSkeleton title={t('commandsPage.editor.channels')} buttons={[t('pickers.addChannel')]} />
    </div>
  );
}
