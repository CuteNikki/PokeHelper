import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { Appeals } from '@/components/appeals';
import { Center } from '@/components/center';
import { Account } from '@/components/site/account';
import { fetchMyBlacklist } from '@/lib/bot';
import { PRIVATE } from '@/lib/metadata';
import { getManagedServers } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('appeal'))('title'), ...PRIVATE };
}

/** Where someone reads why they or a server they manage is on the blacklist, appeals it, and finds the answer. The bot links here. */
export default async function Page() {
  const [t, { user }, managed] = await Promise.all([getTranslations('appeal'), requireSession(), getManagedServers()]);
  const blacklist = await fetchMyBlacklist(
    user.id,
    managed.map((server) => server.id),
  );
  const shown = new Set(blacklist.servers.map((server) => server.id));
  return (
    <Center title={t('title')} account={<Account />}>
      <Appeals blacklist={blacklist} servers={managed.filter((server) => shown.has(server.id))} />
    </Center>
  );
}
