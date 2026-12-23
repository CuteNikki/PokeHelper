import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { BlacklistEntryPage } from '@/components/blacklist/entry-page';
import { fetchBlacklistEntry } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('blacklistPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/admin/blacklist/[entryId]'>) {
  const [{ entryId }, { user }] = await Promise.all([params, requireSession()]);
  const entry = await orNotFound(fetchBlacklistEntry(user.id, entryId));
  return <BlacklistEntryPage key={entry.id} entry={entry} />;
}
