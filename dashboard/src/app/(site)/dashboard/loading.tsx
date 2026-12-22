import { ServerListSkeleton } from '@/components/server-list-skeleton';

/** How many server cards to show while the list loads: one row of the widest layout. */
const PLACEHOLDER_CARDS = 3;

export default function Loading() {
  return <ServerListSkeleton cards={PLACEHOLDER_CARDS} />;
}
