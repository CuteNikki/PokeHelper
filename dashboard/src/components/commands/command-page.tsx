'use client';

import type { CommandOverwrite, CommandsAnswer, ServerAnswer } from 'bot/api';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { saveCommandPermissions } from '@/app/dashboard/[serverId]/commands/actions';
import { commandName } from '@/components/commands/list';
import { AccessNote, OverwriteEditor, useDefaultText } from '@/components/commands/shared';
import { PageHeader } from '@/components/page-header';
import { SaveBar } from '@/components/save-bar';
import { SETTINGS_PAGE } from '@/components/settings/list-setting';
import { Section, Setting } from '@/components/settings/section';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useDraft } from '@/hooks/use-draft';
import { serverPath } from '@/lib/pages';

interface Settings {
  /** Whether it has its own permissions, or goes by those for all commands. */
  own: boolean;
  overwrites: CommandOverwrite[];
}

interface LayoutProps {
  title: string;
  backHref?: string;
  note?: React.ReactNode;
  facts: { description: React.ReactNode; default: React.ReactNode };
  own: React.ReactNode;
  editor?: React.ReactNode;
}

function Layout({ title, backHref, note, facts, own, editor }: LayoutProps) {
  const t = useTranslations('commandsPage');
  return (
    <>
      <PageHeader title={title} back={{ href: backHref, label: t('item.back') }} />
      <div className={SETTINGS_PAGE}>
        {note}
        <Section title={t('item.about')}>
          <dl className='grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm'>
            {Object.entries(facts).map(([key, value]) => (
              <div key={key} className='col-span-2 grid grid-cols-subgrid'>
                <dt className='text-muted-foreground'>{t(`item.facts.${key as keyof LayoutProps['facts']}`)}</dt>
                <dd className='min-w-0'>{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
        <Section title={t('item.permissions')}>
          {own}
          {editor}
        </Section>
      </div>
    </>
  );
}

interface CommandPageProps {
  server: ServerAnswer;
  loaded: CommandsAnswer;
  commandId: string;
  canChange: boolean;
}

/** Who may use one command: by the permissions for all of them, or by its own, like a command's page in Discord's settings. */
export function CommandPage({ server, loaded, commandId, canChange }: CommandPageProps) {
  const t = useTranslations('commandsPage');
  const defaultText = useDefaultText();
  const id = useId();
  const { answer, settings, change, bar } = useDraft<CommandsAnswer, Settings>({
    loaded,
    settingsOf: (current) => {
      const overwrites = current.overwrites[commandId] ?? [];
      return { own: overwrites.length > 0, overwrites };
    },
    // Without any, Discord takes it as going by those for all commands
    problemOf: (draft) => (draft.own && draft.overwrites.length === 0 ? t('item.emptyProblem') : null),
    save: (draft) => saveCommandPermissions(server.id, commandId, draft.own ? draft.overwrites : []),
  });
  // Always there, as the page isn't shown for commands that aren't
  const command = answer.commands.find((entry) => entry.id === commandId)!;
  const isLocked = !canChange || !answer.canManageRoles;
  const listPath = serverPath(server.id, 'commands');

  return (
    <>
      <Layout
        title={commandName(command)}
        backHref={listPath}
        note={<AccessNote canChange={canChange} canManageRoles={answer.canManageRoles} returnTo={serverPath(server.id, `commands/${commandId}`)} />}
        facts={{ description: command.description || t(`kinds.${command.kind}`), default: defaultText(command) }}
        own={
          <Setting id={`${id}-own`} label={t('item.own.label')} hint={t('item.own.hint')}>
            <Switch
              id={`${id}-own`}
              checked={settings.own}
              disabled={isLocked}
              // Starts from those for all commands, like in Discord
              onCheckedChange={(own) => change(() => ({ own, overwrites: own ? (answer.overwrites[answer.applicationId] ?? []) : [] }))}
            />
          </Setting>
        }
        editor={
          settings.own && (
            <OverwriteEditor
              server={server}
              answer={answer}
              overwrites={settings.overwrites}
              disabled={isLocked}
              onChange={(overwrites) => change((current) => ({ ...current, overwrites }))}
            />
          )
        }
      />
      <SaveBar {...bar} />
    </>
  );
}

export function CommandSkeleton() {
  const t = useTranslations('commandsPage.item');
  return (
    <Layout
      title=''
      facts={{ description: <Skeleton className='my-0.5 h-4 w-full max-w-64' />, default: <Skeleton className='my-0.5 h-4 w-48 max-w-full' /> }}
      own={
        <Setting label={t('own.label')} hint={t('own.hint')}>
          <Switch disabled />
        </Setting>
      }
    />
  );
}
