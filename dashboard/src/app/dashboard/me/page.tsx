import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MeOverview } from '@/components/me/overview';
import { getMe } from '@/lib/me';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('overview.title') };
}

export default async function Page() {
  const [{ user }, me] = await Promise.all([requireSession(), getMe()]);
  return <MeOverview user={user} me={me} />;
}
