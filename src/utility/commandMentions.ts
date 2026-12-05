import type { ApplicationCommand, Client, Collection } from 'discord.js';

/** The IDs of the bot's commands as registered with Discord, by name, which mentions of them need. */
const commandIds = new Map<string, string>();

/** Remember the IDs of the registered commands, like after fetching them, so the texts can mention them. */
export function setCommandIds(commands: Collection<string, Pick<ApplicationCommand, 'id' | 'name'>>) {
  commandIds.clear();
  for (const command of commands.values()) commandIds.set(command.name, command.id);
}

/** Fetch the bot's registered commands for their IDs. */
export async function loadCommandIds(client: Client<true>) {
  setCommandIds(await client.application.commands.fetch());
}

/**
 * Commands in the texts, like {{command.giveaway start}}: a mention that runs it when clicked, like in the help menu, or the command
 * as code until its ID is known, like before the bot is ready or for one that isn't registered.
 */
export const commandTexts = new Proxy<Record<string, string>>(
  {},
  {
    get: (_, path) => {
      if (typeof path !== 'string') return undefined;
      const id = commandIds.get(path.split(' ')[0] ?? path);
      return id ? `</${path}:${id}>` : `\`/${path}\``;
    },
    has: (_, path) => typeof path === 'string',
  },
);
