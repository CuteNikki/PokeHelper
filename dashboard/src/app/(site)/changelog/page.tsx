import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { highlightsOf, partsOf } from '@/lib/markdown-parts';
import { pageMetadata } from '@/lib/metadata';
import { readText } from '@/lib/texts';
import { SiteText } from '@/components/site/text-page';

export async function generateMetadata(): Promise<Metadata> {
  const [t, text] = await Promise.all([getTranslations('pages.changelog'), readText('texts', 'changelog', await getLocale())]);
  const [{ title, body }] = partsOf(text);
  return pageMetadata({ title: t('title'), description: t('about'), now: `${title}: ${highlightsOf(body).join(' · ')}`, path: '/changelog' });
}

export default function Page() {
  return <SiteText file='changelog' />;
}
