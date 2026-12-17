import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AwayPage } from '@/components/me/away-page';
import { getMe } from '@/lib/me';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('away.title') };
}

export default async function Page() {
  return <AwayPage me={await getMe()} />;
}
