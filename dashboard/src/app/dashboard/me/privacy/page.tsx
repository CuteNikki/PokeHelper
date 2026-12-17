import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PrivacyPage } from '@/components/me/privacy-page';
import { getMe } from '@/lib/me';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('privacy.title') };
}

export default async function Page() {
  return <PrivacyPage me={await getMe()} />;
}
