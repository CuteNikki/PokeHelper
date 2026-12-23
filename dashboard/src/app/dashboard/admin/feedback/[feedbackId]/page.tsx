import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AdminFeedbackItemPage } from '@/components/feedback/admin-item';
import { fetchFeedbackItem } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('feedbackPage'))('title') };
}

export default async function Page({ params }: PageProps<'/dashboard/admin/feedback/[feedbackId]'>) {
  const [{ feedbackId }, { user }] = await Promise.all([params, requireSession()]);
  const feedback = await orNotFound(fetchFeedbackItem(user.id, feedbackId));
  return <AdminFeedbackItemPage key={feedback.id} feedback={feedback} />;
}
