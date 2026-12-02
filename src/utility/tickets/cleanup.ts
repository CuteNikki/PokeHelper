import type { Guild } from 'discord.js';

import { clearTicketTypeEmoji, removeRoleFromTicketTypes } from 'database/tickets';

import { customEmojiId } from 'utility/emoji';
import { syncTicketPanelMessage } from 'utility/tickets/panel';

/** Take a deleted emoji off the types that had it, and update their panels' messages, which Discord wouldn't take with it anymore. */
export async function handleDeletedTicketEmoji(guild: Guild, emojiId: string) {
  const panelIds = await clearTicketTypeEmoji(guild.id, (emoji) => customEmojiId(emoji) === emojiId);
  for (const panelId of panelIds) await syncTicketPanelMessage(guild, panelId);
}

/** Take a deleted role out of the staff of every type. */
export const handleDeletedTicketRole = (guild: Guild, roleId: string) => removeRoleFromTicketTypes(guild.id, roleId);
