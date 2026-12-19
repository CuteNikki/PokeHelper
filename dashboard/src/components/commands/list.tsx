'use client';

import type { CommandInfo, CommandsAnswer, ServerAnswer } from 'bot/api';
import { MessageSquare, Search, SquareSlash, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { saveCommandPermissions } from '@/app/dashboard/[serverId]/commands/actions';
import { AccessNote, OverwriteEditor, OverwriteEditorSkeleton, useDefaultText } from '@/components/commands/shared';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { ItemList, ItemListSkeleton, ItemRow } from '@/components/settings/item-list';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section } from '@/components/settings/section';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { useDraft } from '@/hooks/use-draft';
import { serverPath } from '@/lib/pages';

export const COMMAND_ICONS = { slash: SquareSlash, user: UserRound, message: MessageSquare } satisfies Record<CommandInfo['kind'], unknown>;

/** How a command is called: with a slash in front, or as it's listed in the menu on members or messages. */
export const commandName = (command: CommandInfo) => (command.kind === 'slash' ? `/${command.name}` : command.name);

/** A search for commands by name, which narrows the list down as it's typed. */
function SearchBox({ value, onChange }: { value: string; onChange?: (value: string) => void }) {
  const t = useTranslations('commandsPage.list');
  return (
    <InputGroup>
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        value={value}
        disabled={!onChange}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={t('search')}
        aria-label={t('search')}
      />
    </InputGroup>
  );
}

function Layout({ note, all, search, list }: { note?: React.ReactNode; all: React.ReactNode; search: React.ReactNode; list: React.ReactNode }) {
  const t = useTranslations('commandsPage');
  return (
    <>
      <PageHeader title={t('title')} />
      <div className={SETTINGS_PAGE}>
        {note}
        <Section title={t('all.title')} hint={t('all.hint')}>
          {all}
        </Section>
        <Section title={t('list.title')} hint={t('list.hint')}>
          {search}
          {list}
        </Section>
      </div>
    </>
  );
}

interface CommandsPageProps {
  server: ServerAnswer;
  loaded: CommandsAnswer;
  /** Whether their login lets the dashboard change command permissions. */
  canChange: boolean;
}

/** Who may use the bot's commands on the server, like Server Settings > Integrations in Discord: for all of them, and each its own. */
export function CommandsPage({ server, loaded, canChange }: CommandsPageProps) {
  const t = useTranslations('commandsPage');
  const defaultText = useDefaultText();
  const [search, setSearch] = useState('');
  const { answer, settings, change, bar } = useDraft({
    loaded,
    settingsOf: (current) => current.overwrites[current.applicationId] ?? [],
    problemOf: () => null,
    save: (overwrites, current) => saveCommandPermissions(server.id, current.applicationId, overwrites),
  });

  const text = search.trim().toLowerCase().replace(/^\//, '');
  const shown = answer.commands.filter((command) => command.name.toLowerCase().includes(text));

  return (
    <>
      <Layout
        note={<AccessNote canChange={canChange} canManageRoles={answer.canManageRoles} returnTo={serverPath(server.id, 'commands')} />}
        all={
          <OverwriteEditor
            server={server}
            answer={answer}
            overwrites={settings}
            disabled={!canChange || !answer.canManageRoles}
            onChange={(overwrites) => change(() => overwrites)}
          />
        }
        search={<SearchBox value={search} onChange={setSearch} />}
        list={
          <ItemList count={shown.length} none={t(search.trim() ? 'list.noMatch' : 'list.none')} footer={<></>}>
            {shown.map((command) => {
              const own = answer.overwrites[command.id]?.length ?? 0;
              return (
                <ItemRow
                  key={command.id}
                  href={serverPath(server.id, `commands/${command.id}`)}
                  icon={COMMAND_ICONS[command.kind]}
                  iconLabel={command.kind === 'slash' ? undefined : t(`kinds.${command.kind}`)}
                  name={commandName(command)}
                  hint={command.description || defaultText(command)}
                  state={own > 0 ? { tone: 'good', label: t('list.own', { count: own }) } : { tone: 'idle', label: t('list.synced') }}
                />
              );
            })}
          </ItemList>
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

export function CommandsSkeleton() {
  return <Layout all={<OverwriteEditorSkeleton />} search={<SearchBox value='' />} list={<ItemListSkeleton footer={<></>} />} />;
}
