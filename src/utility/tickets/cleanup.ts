import type { Guild } from 'discord.js';

import { clearTicketTypeEmoji, getTicketPanels, removeRoleFromTicketTypes, updateTicketPanel, updateTicketType } from 'database/tickets';

import { customEmojiId } from 'utility/emoji';
import { hasButtonEmoji, withoutButtonEmoji } from 'utility/messages/slots';
import { panelContentOf, ticketContentOf } from 'utility/tickets/content';
import { syncTicketPanelMessage } from 'utility/tickets/panel';

/**
 * Take a deleted emoji off the types that had it and off the buttons in the messages around tickets, and update the panels' messages, which
 * Discord wouldn't take with it anymore.
 */
export async function handleDeletedTicketEmoji(guild: Guild, emojiId: string) {
  const isDeleted = (emoji: string) => customEmojiId(emoji) === emojiId;
  const panelIds = new Set(await clearTicketTypeEmoji(guild.id, isDeleted));
  for (const panel of await getTicketPanels(guild.id)) {
    const content = panelContentOf(panel);
    if (hasButtonEmoji(content, isDeleted)) {
      await updateTicketPanel(panel.id, { message: withoutButtonEmoji(content, isDeleted) });
      panelIds.add(panel.id);
    }
    for (const type of panel.types) {
      const opening = ticketContentOf(type);
      if (hasButtonEmoji(opening, isDeleted)) await updateTicketType(type.id, { message: withoutButtonEmoji(opening, isDeleted) });
    }
  }
  for (const panelId of panelIds) await syncTicketPanelMessage(guild, panelId);
}

/** Take a deleted role out of the staff of every type. */
export const handleDeletedTicketRole = (guild: Guild, roleId: string) => removeRoleFromTicketTypes(guild.id, roleId);
