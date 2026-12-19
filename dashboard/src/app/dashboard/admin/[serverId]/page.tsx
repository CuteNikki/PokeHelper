import type { Metadata } from 'next';
import { cache } from 'react';

import { AdminServerPage } from '@/components/admin/server-page';
import { fetchAdminMembers, fetchAdminServer } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

/** Asked once for the title and the page. */
const getServer = cache(async (serverId: string) => orNotFound(fetchAdminServer((await requireSession()).user.id, serverId)));

export async function generateMetadata({ params }: PageProps<'/dashboard/admin/[serverId]'>): Promise<Metadata> {
  return { title: (await getServer((await params).serverId)).name };
}

export default async function Page({ params }: PageProps<'/dashboard/admin/[serverId]'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, members] = await Promise.all([getServer(serverId), orNotFound(fetchAdminMembers(user.id, serverId, {}))]);
  return <AdminServerPage server={server} members={members} />;
}
