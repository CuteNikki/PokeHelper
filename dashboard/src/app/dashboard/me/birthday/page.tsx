import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { BirthdayPage } from '@/components/me/birthday-page';
import { getMe } from '@/lib/me';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('me'))('birthday.title') };
}

export default async function Page() {
  return <BirthdayPage me={await getMe()} />;
}
