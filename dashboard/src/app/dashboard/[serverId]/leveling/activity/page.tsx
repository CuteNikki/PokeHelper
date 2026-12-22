import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ActivityPage } from '@/components/activity/activity-page';
import { searchOf } from '@/lib/activity';
import { fetchActivity } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('activityPage'))('title') };
}

export default async function Page({ params, searchParams }: PageProps<'/dashboard/[serverId]/leveling/activity'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const query = searchOf(await searchParams);
  const [server, activity] = await Promise.all([getServer(serverId), orNotFound(fetchActivity(user.id, serverId, query))]);
  // A new page for every server, so what's picked doesn't stay from the last one
  return <ActivityPage key={server.id} server={server} activity={activity} />;
}
