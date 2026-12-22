import { OverviewSkeleton } from '@/components/dashboard-skeletons';
import { ServerSkeleton } from '@/components/server-skeleton';

/** Opening a server, before its sidebar is there. */
export default function Loading() {
  return <ServerSkeleton overview={<OverviewSkeleton />} />;
}
