import { redirect } from 'next/navigation';

import { SERVERS } from '@/lib/sample';

export default function Page() {
  redirect(`/${SERVERS[0].id}/welcome`);
}
