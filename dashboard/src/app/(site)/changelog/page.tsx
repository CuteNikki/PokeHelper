import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { pageMetadata } from '@/lib/metadata';
import { SiteText } from '@/components/site/text-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages.changelog');
  return pageMetadata({ title: t('title'), description: t('about'), path: '/changelog' });
}

export default function Page() {
  return <SiteText file='changelog' />;
}
