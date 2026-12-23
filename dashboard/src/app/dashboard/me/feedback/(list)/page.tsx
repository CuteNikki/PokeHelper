import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MyFeedbackPage } from '@/components/feedback/my-list';
import { fetchMyFeedback } from '@/lib/bot';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('feedbackPage'))('title') };
}

export default async function Page() {
  const { user } = await requireSession();
  return <MyFeedbackPage feedback={await fetchMyFeedback(user.id)} />;
}
