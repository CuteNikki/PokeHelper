import {
  type AnyThreadChannel,
  ChannelType,
  RESTJSONErrorCodes,
  type TextChannel,
  type User,
  type Webhook,
  type WebhookMessageCreateOptions,
  type WebhookMessageEditOptions,
} from 'discord.js';

import { isDiscordError } from 'utility/discord';

/** What the bot's webhook is called in the channel's settings. Each message has the name of the member who wrote it instead. */
const WEBHOOK_NAME = 'Modmail';
/** The most characters in the name of a webhook's message. */
const MAX_NAME_LENGTH = 80;

/** The bot's webhook in each staff channel, from when it's asked for, so two messages at once can't make two. */
const webhooks = new Map<string, Promise<Webhook>>();

/** Find the bot's webhook in a channel, or make it. Only the ones the bot made itself come with what's needed to post. */
async function findWebhook(channel: TextChannel): Promise<Webhook> {
  const own = (await channel.fetchWebhooks()).find((webhook) => webhook.token && webhook.owner?.id === channel.client.user.id);
  return own ?? channel.createWebhook({ name: WEBHOOK_NAME, reason: 'Modmail' });
}

/** The bot's webhook in a staff channel. */
export function webhookIn(channel: TextChannel): Promise<Webhook> {
  const known = webhooks.get(channel.id);
  if (known) return known;
  const found = findWebhook(channel);
  webhooks.set(channel.id, found);
  // Looked for again next time
  found.catch(() => webhooks.delete(channel.id));
  return found;
}

/** Make sure the bot can post as members in a channel, before anything is started there. Throws if it can't, like with no webhooks left. */
export const prepareWebhook = async (channel: TextChannel) => void (await webhookIn(channel));

/** Use a channel's webhook, or a new one if it was deleted or moved to another channel meanwhile. */
async function withWebhook<T>(thread: AnyThreadChannel, use: (webhook: Webhook) => Promise<T>): Promise<T> {
  const channel = thread.parent;
  if (channel?.type !== ChannelType.GuildText) throw new Error(`The modmail thread ${thread.id} has no channel to post through`);
  try {
    return await use(await webhookIn(channel));
  } catch (error) {
    if (!isDiscordError(error, RESTJSONErrorCodes.UnknownWebhook, RESTJSONErrorCodes.UnknownChannel)) throw error;
    webhooks.delete(channel.id);
    return use(await webhookIn(channel));
  }
}

/** Someone's name as a webhook can have it. Discord refuses its own name and Clyde in them, so those get an invisible space. */
export const webhookName = (name: string) => name.replace(/(d)(iscord)|(c)(lyde)/gi, (match) => `${match[0]}\u200B${match.slice(1)}`).slice(0, MAX_NAME_LENGTH);

/** Post in a thread as a member, with their name and picture. Never pings anyone. */
export const postAs = (thread: AnyThreadChannel, user: User, message: Pick<WebhookMessageCreateOptions, 'content' | 'components' | 'files' | 'flags'>) =>
  withWebhook(thread, (webhook) =>
    webhook.send({
      ...message,
      threadId: thread.id,
      username: webhookName(user.displayName),
      avatarURL: user.displayAvatarURL({ extension: 'png', size: 128 }),
      allowedMentions: { parse: [] },
    }),
  );

/** Edit a posted message. One that becomes made of components needs its content set to null, as Discord refuses both. */
export const editPosted = (
  thread: AnyThreadChannel,
  messageId: string,
  message: Pick<WebhookMessageEditOptions, 'content'> & Pick<WebhookMessageCreateOptions, 'components' | 'flags'>,
) =>
  withWebhook(thread, (webhook) =>
    webhook.editMessage(messageId, { ...message, flags: message.flags as never, threadId: thread.id, allowedMentions: { parse: [] } }),
  );
