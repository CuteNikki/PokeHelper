import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { RemindersPage } from '@/components/me/reminders-page';
import { getMe } from '@/lib/me';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('reminders.title') };
}

export default async function Page() {
  return <RemindersPage me={await getMe()} />;
}
