import {
  channelMention,
  ChannelType,
  MessageFlags,
  type Guild,
  type GuildMember,
  type Message,
  type MessageSnapshot,
  type PermissionsString,
} from 'discord.js';

import { getCustomMessageByMessageId, type CustomMessage } from 'database/customMessages';

import { fetchChannel, formatPermissions, isMessageGone } from 'utility/discord';
import type { Translate } from 'utility/i18next';
import { blocksOf, isEmptyContent, type MessageContent } from 'utility/messages/content';
import { convertMessage, COPY_LOSSES, type CopyLoss, type MessageSource } from 'utility/messages/convert';
import { serverEmojis } from 'utility/emojis';
import { postProblem } from 'utility/messages/manage';

/** Where a message to copy is. */
export interface CopyTarget {
  channelId: string;
  messageId: string;
}

/** What the bot, and whoever copies a message, need in its channel. */
const READ_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'ReadMessageHistory'];
/** A mention in a text, which pings once the copy is posted. */
const PINGS = /<@[!&]?\d+>|@everyone|@here/;

/** The parts of a message that can be copied. A forwarded message's are in the copy of the original it carries. */
export function messageSource(message: Message): MessageSource {
  const parts: Message | MessageSnapshot = message.messageSnapshots?.first() ?? message;
  return {
    content: parts.content ?? '',
    // A message of components shows its attachments in those, and any others not at all
    attachments: (parts.flags?.has(MessageFlags.IsComponentsV2) ? [] : [...parts.attachments.values()]).map((file) => ({
      url: file.url,
      proxy_url: file.proxyURL,
      content_type: file.contentType,
      description: file.description,
      spoiler: file.spoiler,
    })),
    embeds: parts.embeds.map((embed) => embed.toJSON()),
    components: parts.components.map((component) => component.toJSON()),
    // A forward doesn't say who wrote it
    fromBot: parts.author?.bot ?? true,
    hasExtras: (parts.stickers?.size ?? 0) > 0 || Boolean(message.poll),
  };
}

/** Whether a member can read a channel themselves, so a copy doesn't show them a message they can't see. */
async function canRead(member: GuildMember, channel: Message<true>['channel']): Promise<boolean> {
  const permissions = channel.permissionsFor(member);
  if (!permissions.has(READ_PERMISSIONS)) return false;
  if (!channel.isThread() || channel.type !== ChannelType.PrivateThread || permissions.has('ManageThreads')) return true;
  return channel.members.fetch(member.id).then(Boolean, () => false);
}

/**
 * Get a message and make the content of a custom message from it, or say why that can't be done. One built with the bot is taken as it is,
 * with all of its buttons.
 */
export async function copyContent(
  guild: Guild,
  member: GuildMember,
  { channelId, messageId }: CopyTarget,
  t: Translate,
): Promise<{ content: MessageContent; lost: Set<CopyLoss> } | { error: string }> {
  const channel = await fetchChannel(guild.client, channelId);
  // The same answer for a channel they can't see as for none, so this doesn't tell them it exists
  if (!channel?.isTextBased() || channel.isDMBased() || channel.guildId !== guild.id || !(await canRead(member, channel))) {
    return { error: t('customMessages.copy.notFound') };
  }
  const missing = READ_PERMISSIONS.filter((permission) => !guild.members.me || !channel.permissionsFor(guild.members.me).has(permission));
  if (missing.length > 0) {
    return { error: t('customMessages.copy.permissions', { channel: channelMention(channelId), permissions: formatPermissions(missing, t) }) };
  }

  const own = await getCustomMessageByMessageId(messageId);
  // Only from the channel that was checked, as the link may name another one
  if (own?.guildId === guild.id && own.channelId === channelId && own.published) return { content: own.published, lost: new Set() };

  let message: Message;
  try {
    message = await channel.messages.fetch({ message: messageId, force: true });
  } catch (error) {
    if (isMessageGone(error)) return { error: t('customMessages.copy.notFound') };
    throw error;
  }
  const conversion = convertMessage(messageSource(message), serverEmojis(guild));
  return isEmptyContent(conversion.content) ? { error: t('customMessages.copy.nothing') } : conversion;
}

/** What to know about a copy: what's missing from it, what keeps it from being posted, and that posting it pings. */
export async function copyNotice({ guildId, channelId, draft }: CustomMessage, lost: Set<CopyLoss>, t: Translate): Promise<string> {
  const lines = [t('customMessages.copy.done')];
  if (lost.size > 0) {
    lines.push(
      '',
      t('customMessages.copy.lost'),
      ...COPY_LOSSES.filter((loss) => lost.has(loss)).map((loss) => `- ${t(`customMessages.copy.losses.${loss}`)}`),
    );
  }
  const problem = await postProblem(guildId, draft);
  // One without a channel is only shown by buttons, which never ping
  const hasPings = channelId !== null && blocksOf(draft).some((block) => block.type === 'text' && PINGS.test(block.text));
  if (problem || hasPings) lines.push('');
  if (problem) lines.push(t('settings.warning', { warning: t(`customMessages.problems.${problem}`) }));
  if (hasPings) lines.push(t('settings.warning', { warning: t('customMessages.copy.pings') }));
  return lines.join('\n');
}
