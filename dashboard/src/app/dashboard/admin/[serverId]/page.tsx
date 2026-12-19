import type { Metadata } from 'next';
import { cache } from 'react';

import { AdminServerPage } from '@/components/admin/server-page';
import { fetchAdminServer } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

/** Asked once for the title and the page. */
const getServer = cache(async (serverId: string) => orNotFound(fetchAdminServer((await requireSession()).user.id, serverId)));

export async function generateMetadata({ params }: PageProps<'/dashboard/admin/[serverId]'>): Promise<Metadata> {
  return { title: (await getServer((await params).serverId)).name };
}

export default async function Page({ params }: PageProps<'/dashboard/admin/[serverId]'>) {
  return <AdminServerPage server={await getServer((await params).serverId)} />;
}
