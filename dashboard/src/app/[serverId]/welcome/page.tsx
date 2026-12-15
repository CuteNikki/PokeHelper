import { notFound } from 'next/navigation';

import { WelcomePage } from '@/components/welcome-page';
import { findServer } from '@/lib/sample';

export default async function Page({ params }: PageProps<'/[serverId]/welcome'>) {
  const server = findServer((await params).serverId);
  if (!server) notFound();
  // A new page for every server, so nothing that's open or selected stays from the last one
  return <WelcomePage key={server.id} server={server} />;
}
