import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AdminServersPage } from '@/components/admin/servers-page';
import { fetchAdminServers } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin'))('servers.title') };
}

export default async function Page() {
  const { user } = await requireSession();
  return <AdminServersPage answer={await orNotFound(fetchAdminServers(user.id))} />;
}
