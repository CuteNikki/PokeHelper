import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { BlacklistPage } from '@/components/blacklist/list';
import { fetchBlacklist } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('blacklistPage'))('title') };
}

export default async function Page() {
  const { user } = await requireSession();
  return <BlacklistPage blacklist={await orNotFound(fetchBlacklist(user.id, { state: null, search: '', page: 1 }))} />;
}
