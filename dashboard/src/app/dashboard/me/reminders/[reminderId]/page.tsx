import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { ReminderPage } from '@/components/me/reminder-page';
import { getMe } from '@/lib/me';

export async function generateMetadata({ params }: PageProps<'/dashboard/me/reminders/[reminderId]'>): Promise<Metadata> {
  const { reminderId } = await params;
  const reminder = (await getMe()).reminders.find((entry) => entry.id === reminderId);
  return { title: reminder?.text ?? (await getTranslations('me'))('reminders.title') };
}

export default async function Page({ params }: PageProps<'/dashboard/me/reminders/[reminderId]'>) {
  const { reminderId } = await params;
  const me = await getMe();
  // Gone off, or deleted in Discord meanwhile
  if (!me.reminders.some((reminder) => reminder.id === reminderId)) notFound();
  return <ReminderPage key={reminderId} me={me} reminderId={reminderId} />;
}
