import { type AttachmentBuilder, ContainerBuilder, type Guild, TextDisplayBuilder } from 'discord.js';

import type { TicketType } from 'database/tickets';

import { logFailure, quietMessageOf } from 'utility/response';
import { missingBotPermissions } from 'utility/settings';
import { type ResponseKind, ThemeColors } from 'utility/theme';
import { TICKET_LOG_PERMISSIONS } from 'utility/tickets/access';
import { transcriptFileComponents } from 'utility/tickets/transcript';

/**
 * Post in a type's log channel, like that a ticket opened or was rated. Nothing happens without a log channel, or where the bot can't
 * post, which the type's settings warn about. Never pings anyone, as it names who opened and closed tickets.
 */
export async function postTicketLog(
  guild: Guild,
  type: Pick<TicketType, 'logChannelId'> | null,
  content: string,
  kind: ResponseKind,
  files: AttachmentBuilder[] = [],
) {
  const channelId = type?.logChannelId;
  if (!channelId) return;
  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isSendable() || missingBotPermissions(guild, channelId, TICKET_LOG_PERMISSIONS).length > 0) return;

  const container = new ContainerBuilder().setAccentColor(ThemeColors[kind]).addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
  if (files.length > 0) container.addFileComponents(transcriptFileComponents(files));
  await channel.send({ ...quietMessageOf(container), files }).catch(logFailure(`Failed to post a ticket log in channel ${channelId} of guild ${guild.id}`));
}
