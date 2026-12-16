import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { TempVoicePage } from '@/components/temporary-voice-page';
import { fetchTempVoice } from '@/lib/bot';
import { getServer, orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations())('guides.temporary-voice.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/[serverId]/temporary-voice'>) {
  const { serverId } = await params;
  const { user } = await requireSession();
  const [server, tempVoice] = await Promise.all([getServer(serverId), orNotFound(fetchTempVoice(user.id, serverId))]);
  // A new page for every server, so nothing that's changed or open stays from the last one
  return <TempVoicePage key={server.id} server={server} tempVoice={tempVoice} />;
}
