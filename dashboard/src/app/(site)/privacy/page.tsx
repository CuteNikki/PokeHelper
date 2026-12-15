import type { Metadata } from 'next';

import { LegalPage } from '@/components/site/legal-page';

export const metadata: Metadata = { title: 'Privacy Policy', description: 'What data Poke Helper stores, why, and for how long.' };

export default function Page() {
  return <LegalPage file='PRIVACY.md' />;
}
