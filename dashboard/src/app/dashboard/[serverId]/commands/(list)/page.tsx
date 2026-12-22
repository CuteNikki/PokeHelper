import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { CommandsPage } from '@/components/commands/list';
import { fetchLocalCommands } from '@/lib/commands';
import { COMMAND_PERMISSIONS_SCOPE } from '@/lib/discord';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('commandsPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/commands'>) {
  const { serverId } = await params;
  const { user, scopes } = await requireSession();
  const [server, answer] = await Promise.all([getServer(serverId), orNotFound(fetchLocalCommands(user.id, serverId))]);
  return <CommandsPage key={server.id} server={server} loaded={answer} canChange={scopes?.includes(COMMAND_PERMISSIONS_SCOPE) ?? false} />;
}
