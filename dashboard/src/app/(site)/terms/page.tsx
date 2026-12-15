import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { pageMetadata } from '@/lib/metadata';
import { LegalPage } from '@/components/site/legal-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('legal.terms');
  return pageMetadata({ title: t('title'), description: t('about'), path: '/terms' });
}

export default function Page() {
  return <LegalPage file='terms' />;
}
