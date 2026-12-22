import { getOpenTalkThreadIds } from 'database/modmail';

/**
 * The threads of open conversations, so a message can be told to be in one without asking the database for every message on every
 * server. Loaded when the bot starts and kept up to date as conversations start and close.
 */
const openThreads = new Set<string>();

export async function loadOpenTalks() {
  const ids = await getOpenTalkThreadIds();
  openThreads.clear();
  for (const id of ids) openThreads.add(id);
}

export const isOpenTalkThread = (channelId: string) => openThreads.has(channelId);
export const markThreadOpen = (threadId: string) => openThreads.add(threadId);
export const markThreadClosed = (threadId: string) => openThreads.delete(threadId);
