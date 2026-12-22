import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { CommandPage } from '@/components/commands/command-page';
import { fetchLocalCommands } from '@/lib/commands';
import { COMMAND_PERMISSIONS_SCOPE } from '@/lib/discord';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('commandsPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/commands/[commandId]'>) {
  const { serverId, commandId } = await params;
  const { user, scopes } = await requireSession();
  const [server, answer] = await Promise.all([getServer(serverId), orNotFound(fetchLocalCommands(user.id, serverId))]);
  if (!answer.commands.some((command) => command.id === commandId)) notFound();
  return <CommandPage key={commandId} server={server} loaded={answer} commandId={commandId} canChange={scopes?.includes(COMMAND_PERMISSIONS_SCOPE) ?? false} />;
}
