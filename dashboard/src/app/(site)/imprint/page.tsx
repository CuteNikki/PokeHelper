import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { LegalPage } from '@/components/site/legal-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('legal.imprint');
  return { title: t('title'), description: t('about') };
}

export default function Page() {
  return <LegalPage file='imprint' />;
}
