import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FriendCodesPage } from '@/components/me/friend-codes-page';
import { getMe } from '@/lib/me';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('friendCodes.title') };
}

export default async function Page() {
  return <FriendCodesPage me={await getMe()} />;
}
