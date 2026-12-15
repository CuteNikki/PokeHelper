import type { Metadata } from 'next';

import { LegalPage } from '@/components/site/legal-page';

export const metadata: Metadata = { title: 'Terms of Service', description: 'The terms that apply to using Poke Helper.' };

export default function Page() {
  return <LegalPage file='TERMS.md' />;
}
