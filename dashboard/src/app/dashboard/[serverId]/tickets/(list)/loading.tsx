import { TicketPanelsSkeleton } from '@/components/tickets/list-page';

/** The list of ticket panels, in its server's sidebar. In a folder of its own, as it would be shown before a single panel too. */
export default function Loading() {
  return <TicketPanelsSkeleton />;
}
