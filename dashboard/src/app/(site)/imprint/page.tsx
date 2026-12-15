import type { Metadata } from 'next';

import { LegalPage } from '@/components/site/legal-page';

export const metadata: Metadata = { title: 'Imprint', description: 'Who runs Poke Helper, and how to reach them.' };

export default function Page() {
  return <LegalPage file='imprint' />;
}
