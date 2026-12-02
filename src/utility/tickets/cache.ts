import { getOpenTicketChannelIds } from 'database/tickets';

/**
 * The channels of open tickets, so a message can be told to be in one without asking the database for every message on every server.
 * Loaded when the bot starts and kept up to date as tickets open, close and reopen.
 */
const openChannels = new Set<string>();

export async function loadOpenTickets() {
  const ids = await getOpenTicketChannelIds();
  openChannels.clear();
  for (const id of ids) openChannels.add(id);
}

export const isOpenTicketChannel = (channelId: string) => openChannels.has(channelId);
export const markTicketOpen = (channelId: string) => openChannels.add(channelId);
export const markTicketClosed = (channelId: string) => openChannels.delete(channelId);
