import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MemberActivityPage } from '@/components/activity/member-page';
import { searchOf } from '@/lib/activity';
import { fetchMemberActivity } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('activityPage'))('title') };
}

export default async function Page({ params, searchParams }: PageProps<'/dashboard/[serverId]/leveling/activity/[userId]'>) {
  const { serverId, userId } = await params;
  const { user } = await requireSession();
  const query = searchOf(await searchParams);
  const [server, activity] = await Promise.all([getServer(serverId), orNotFound(fetchMemberActivity(user.id, serverId, userId, query))]);
  return <MemberActivityPage key={activity.userId} server={server} activity={activity} />;
}
