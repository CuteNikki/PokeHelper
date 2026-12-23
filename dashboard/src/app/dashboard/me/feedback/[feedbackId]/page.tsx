import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MyFeedbackItemPage } from '@/components/feedback/my-item';
import { fetchMyFeedbackItem } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('feedbackPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/me/feedback/[feedbackId]'>) {
  const [{ feedbackId }, { user }] = await Promise.all([params, requireSession()]);
  const feedback = await orNotFound(fetchMyFeedbackItem(user.id, feedbackId));
  return <MyFeedbackItemPage key={feedback.id} feedback={feedback} />;
}
