import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AdminUsagePage } from '@/components/admin/usage-page';
import { fetchAdminUsage } from '@/lib/bot';
import { orNotFound } from '@/lib/servers';
import { requireSession } from '@/lib/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin'))('usage.title') };
}

export default async function Page() {
  const { user } = await requireSession();
  return <AdminUsagePage usage={await orNotFound(fetchAdminUsage(user.id, 'week'))} />;
}
