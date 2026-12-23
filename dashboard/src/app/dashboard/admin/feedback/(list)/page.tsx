import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AdminFeedbackPage } from '@/components/feedback/admin-list';
import { fetchFeedback } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('feedbackPage'))('title') };
}

export default async function Page() {
  const { user } = await requireSession();
  return <AdminFeedbackPage feedback={await orNotFound(fetchFeedback(user.id, { kind: null, state: null, search: '', page: 1 }))} />;
}
