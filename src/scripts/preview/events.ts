import type { ClientEvents } from 'discord.js';

import type { ExtendedClient } from 'classes/base/client';
import type { Event } from 'classes/base/event';

import { getFilesFrom } from 'utility/files';

import type { Chat } from './discord';

/**
 * The bot's event handlers, for steps where a member does something, like writing a message or joining. Each event goes to
 * every handler of it, like on Discord, and the step waits until they're done. Handlers only Discord's startup calls, like
 * the ready ones, are never called.
 */

type Handler = Event<keyof ClientEvents>;

export async function loadEventHandlers(): Promise<Map<string, Handler[]>> {
  const handlers = new Map<string, Handler[]>();
  for (const file of await getFilesFrom('src/handlers/events')) {
    const event = ((await import(file)) as { default?: Handler }).default;
    if (!event?.options?.name) continue;
    handlers.set(event.options.name, [...(handlers.get(event.options.name) ?? []), event]);
  }
  return handlers;
}

/** How long the chat has to stay the same before a step counts as done, and the most a step waits. */
const QUIET_MS = 100;
const MAX_WAIT_MS = 3_000;

/** Send an event to its handlers, then wait for what they started without waiting for it, like a reply sent later. */
export async function dispatch<T extends keyof ClientEvents>(
  client: ExtendedClient,
  handlers: Map<string, Handler[]>,
  chat: Chat,
  name: T,
  ...args: ClientEvents[T]
) {
  // Each handler takes the arguments of its own event, which is this one, as they're looked up by its name
  const run = (handler: Handler) => (handler.options.execute as (client: ExtendedClient, ...values: unknown[]) => unknown)(client, ...args);
  const results = await Promise.allSettled((handlers.get(name) ?? []).map(async (handler) => await run(handler)));
  for (const result of results) if (result.status === 'rejected') console.warn(`A ${name} handler failed:`, result.reason);
  const start = Date.now();
  let seen = -1;
  while (seen !== chat.version && Date.now() - start < MAX_WAIT_MS) {
    seen = chat.version;
    await Bun.sleep(QUIET_MS);
  }
}
