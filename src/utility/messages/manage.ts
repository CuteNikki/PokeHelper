import { isDeepStrictEqual } from 'node:util';
import { extname, posix } from 'node:path';

import {
  type Attachment,
  type Guild,
  type GuildMember,
  type Message,
  type MessageMentionOptions,
  type PermissionsString,
  type SendableChannels,
  channelMention,
} from 'discord.js';

import {
  createCustomMessage,
  createMessageFile,
  deleteCustomMessage,
  deleteUnusedFiles,
  discardDraft,
  getCustomMessage,
  getMessageFileInfo,
  getMessageFiles,
  publishDraft,
  saveDraft,
  updateCustomMessage,
  type CustomMessage,
} from 'database/customMessages';

import { cardPermissions, drawCards, hasCards } from 'utility/cards/message';
import { formatPermissions, isMessageGone } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { buildCustomMessage, type LoadedFile } from 'utility/messages/build';
import {
  blocksOf,
  contentProblem,
  mapBlocks,
  MAX_MESSAGE_FILES,
  PICTURE_TYPES,
  picturesOf,
  withColor,
  uploadsOf,
  type Block,
  type ContentProblem,
  type MessageContent,
  type Picture,
} from 'utility/messages/content';
import { isDiscordFile } from 'utility/messages/convert';
import { KeyedQueue } from 'utility/queue';
import type { ResponsePayload } from 'utility/response';
import { missingBotPermissions } from 'utility/settings';
import { placeholderValuesOf } from 'utility/welcome/message';
import { recordChange } from 'utility/history';

/** What the bot needs in the channel a message is posted in. Attaching files only matters for uploaded pictures. */
export const CUSTOM_MESSAGE_CHANNEL_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages'];
const UPLOAD_PERMISSIONS: PermissionsString[] = ['AttachFiles'];
/** How long getting an upload from Discord may take, as changes to the server's messages wait for it. */
const UPLOAD_FETCH_TIMEOUT = 30_000;

/**
 * Changes to a server's messages one after another: two quick edits of a draft can't undo each other, and unused uploads are only cleaned up
 * between changes, never while a new upload is on its way into a draft.
 */
const queue = new KeyedQueue();

type Outcome = { message: CustomMessage } | { error: string };

/** Load the uploaded pictures a message uses, to attach them. */
async function loadFiles(guildId: string, content: MessageContent): Promise<Map<string, LoadedFile>> {
  const ids = uploadsOf(content);
  if (ids.length === 0) return new Map();
  return new Map((await getMessageFiles(guildId, ids)).map((file) => [file.id, file]));
}

/** Build a version of a message with its uploads and its cards drawn, like the posted one for a button that shows it, or the draft for a preview. */
export async function buildVersion(
  guild: Guild,
  message: Pick<CustomMessage, 'id' | 'guildId'>,
  content: MessageContent,
  draft: boolean,
): Promise<ResponsePayload> {
  const files = await loadFiles(message.guildId, content);
  if (!hasCards(content)) return buildCustomMessage(message.id, content, files, draft);
  // Its cards are about the server, in the server's language, as it's the same message for everyone
  const bot = guild.client.user;
  const drawn = await drawCards(content, await placeholderValuesOf(guild, bot.id, []), guildTranslate(guild), bot);
  return buildCustomMessage(message.id, drawn.content, new Map([...files, ...drawn.files]), draft);
}

/** Why a message can't be posted or previewed as it is, or null if it can, with the sizes of the server's uploads looked up. */
export async function postProblem(guildId: string, content: MessageContent): Promise<ContentProblem | null> {
  const files = await getMessageFileInfo(guildId);
  return contentProblem(content, new Map([...files].map(([id, file]) => [id, file.size])));
}

/**
 * What a change makes the draft go past, which it didn't before, or null if nothing. Problems it had already don't keep a change that takes
 * something out from being saved. Emptiness and missing uploads are only checked when it's posted.
 */
async function newLimitProblem(guildId: string, before: MessageContent, after: MessageContent): Promise<ContentProblem | null> {
  const files = await getMessageFileInfo(guildId);
  const sizes = new Map([...files].map(([id, file]) => [id, file.size]));
  const problem = contentProblem(after, sizes);
  if (!problem || problem === 'empty' || problem === 'missingFiles') return null;
  return problem === contentProblem(before, sizes) ? null : problem;
}

/**
 * Change a message's draft. The change gets the draft as it is right now, and returns the new one, or why it can't be made. It's refused
 * when it makes the message go past what Discord takes. Uploads that no message uses anymore are deleted afterwards.
 */
export async function editDraft(
  guildId: string,
  messageId: string,
  change: (draft: MessageContent, message: CustomMessage) => Promise<MessageContent | { error: string }> | MessageContent | { error: string },
  t: Translate,
): Promise<Outcome> {
  return queue.run(guildId, async () => {
    const message = await getCustomMessage(messageId);
    if (message?.guildId !== guildId) return { error: t('customMessages.notFound') };
    const result = await change(structuredClone(message.draft), message);
    const problem = 'error' in result ? null : await newLimitProblem(guildId, message.draft, result);
    // A refused change may have kept uploads already, which nothing uses then
    if ('error' in result || problem) {
      await deleteUnusedFiles(guildId);
      return 'error' in result ? result : { error: t(`customMessages.problems.${problem!}`) };
    }
    const saved = await saveDraft(message.id, result);
    await deleteUnusedFiles(guildId);
    return { message: saved };
  });
}

/**
 * Save everything of a message's draft at once, with its name, unless it was changed since it was loaded.
 * @param isCurrent Whether the saved message is still the one that was loaded.
 * @returns Whether it was saved.
 */
export async function replaceDraft(
  guildId: string,
  messageId: string,
  { name, content }: { name: string; content: MessageContent },
  isCurrent: (message: CustomMessage) => boolean,
) {
  return queue.run(guildId, async () => {
    const message = await getCustomMessage(messageId);
    if (message?.guildId !== guildId || !isCurrent(message)) return false;
    if (name !== message.name) await updateCustomMessage(message.id, { name });
    // Only then it has changes to post. The database keeps fields in its own order, so they aren't compared as text.
    if (!isDeepStrictEqual(content, message.draft)) await saveDraft(message.id, content);
    await deleteUnusedFiles(guildId);
    return true;
  });
}

/** Get a file from Discord with its type, or null if that fails, takes too long, or it's bigger than a message takes. */
export async function download(url: string): Promise<{ data: Uint8Array<ArrayBuffer>; contentType: string } | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(UPLOAD_FETCH_TIMEOUT) });
    if (!response.ok || Number(response.headers.get('content-length')) > DiscordLimits.uploadSize) {
      await response.body?.cancel();
      return null;
    }
    const data = new Uint8Array(await response.arrayBuffer());
    return { data, contentType: response.headers.get('content-type')?.split(';')[0] ?? '' };
  } catch (error) {
    logger.warn(error, 'Failed to get an upload from Discord');
    return null;
  }
}

/**
 * Keep uploaded pictures, for a change in {@link editDraft} to use, which keeps them from being cleaned up before they're in the draft.
 * @returns Their IDs, or why one can't be kept, like a file that isn't a picture.
 */
export async function storeUploads(guildId: string, attachments: Attachment[], t: Translate): Promise<string[] | { error: string }> {
  for (const attachment of attachments) {
    if (!attachment.contentType || !PICTURE_TYPES.includes(attachment.contentType.split(';')[0]!)) {
      return { error: t('customMessages.upload.notPicture', { name: attachment.name }) };
    }
    if (attachment.size > DiscordLimits.uploadSize) return { error: t('customMessages.upload.tooBig', { name: attachment.name }) };
  }
  // Together they have to fit in one message, too, which is checked before getting any of them
  if (attachments.reduce((sum, attachment) => sum + attachment.size, 0) > DiscordLimits.uploadSize) return { error: t('customMessages.problems.fileSize') };

  const ids: string[] = [];
  for (const attachment of attachments) {
    const downloaded = await download(attachment.url);
    if (!downloaded) return { error: t('customMessages.upload.failed', { name: attachment.name }) };
    const file = await createMessageFile(guildId, {
      name: attachment.name,
      contentType: attachment.contentType!.split(';')[0]!,
      data: downloaded.data,
    });
    ids.push(file.id);
  }
  return ids;
}

/** The name of a file from its link, with an ending that fits its type, as Discord goes by that. */
function nameFromLink(url: string, contentType: string): string {
  const name = posix.basename(new URL(url).pathname);
  return /^\.(?:png|jpe?g|gif|webp)$/i.test(extname(name)) ? name : `${name || 'picture'}.${contentType.slice('image/'.length)}`;
}

/**
 * Keep the pictures of a copied message that are on Discord, as links to those stop working. As many as fit in one message.
 * @returns The content with them as uploads, and whether any had to be left out.
 */
async function keepDiscordPictures(guildId: string, content: MessageContent): Promise<{ content: MessageContent; complete: boolean }> {
  const links = new Set(picturesOf(content).flatMap(({ source }) => ('url' in source && isDiscordFile(source.url) ? [source.url] : [])));
  const kept = new Map<string, string>();
  let size = 0;
  for (const url of links) {
    if (kept.size >= MAX_MESSAGE_FILES) break;
    const file = await download(url);
    if (!file || !PICTURE_TYPES.includes(file.contentType) || size + file.data.byteLength > DiscordLimits.uploadSize) continue;
    size += file.data.byteLength;
    kept.set(url, (await createMessageFile(guildId, { name: nameFromLink(url, file.contentType), ...file })).id);
  }

  const keep = (picture: Picture): Picture[] => {
    if (!('url' in picture.source) || !links.has(picture.source.url)) return [picture];
    const upload = kept.get(picture.source.url);
    return upload ? [{ ...picture, source: { upload } }] : [];
  };
  const withUploads = mapBlocks(content, (block): Block[] => {
    if (block.type === 'text' && block.accessory?.type === 'picture') {
      const [picture] = keep(block.accessory.picture);
      return [{ ...block, accessory: picture ? { type: 'picture', picture } : null }];
    }
    if (block.type !== 'pictures') return [block];
    const pictures = block.pictures.flatMap(keep);
    return pictures.length > 0 ? [{ ...block, pictures }] : [];
  });
  return { content: withUploads, complete: kept.size === links.size };
}

/**
 * Create a message with the content of a copied one as its draft. The draft may go past what a message takes, as embeds hold more text, so
 * nothing is cut: posting it says what to shorten.
 */
export async function createFilledMessage(guildId: string, name: string, channelId: string | null, content: MessageContent) {
  return queue.run(guildId, async () => {
    const kept = await keepDiscordPictures(guildId, content);
    return { message: await createCustomMessage(guildId, name, channelId, kept.content), complete: kept.complete };
  });
}

/** The posted message, or null if it was deleted. Other problems, like Discord being down, are thrown, so it isn't posted twice. */
async function fetchPost(guild: Guild, channelId: string, messageId: string): Promise<Message | null> {
  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isTextBased()) return null;
  try {
    return await channel.messages.fetch(messageId);
  } catch (error) {
    if (isMessageGone(error)) return null;
    throw error;
  }
}

/** Delete the posted message, if it's still there. */
async function takeDown(guild: Guild, message: CustomMessage) {
  if (!message.channelId || !message.messageId) return;
  const post = await fetchPost(guild, message.channelId, message.messageId).catch(() => null);
  await post?.delete().catch((error: unknown) => logger.warn(error, `Failed to delete the custom message ${post.id}`));
}

/** The role mentions of a message's texts. */
const mentionedRoles = (content: MessageContent) => [
  ...new Set(blocksOf(content).flatMap((block) => (block.type === 'text' ? [...block.text.matchAll(/<@&(\d+)>/g)].map((match) => match[1]!) : []))),
];

/**
 * Who a newly posted message pings: like when the person posting it wrote it themselves, members always, and @everyone, @here and any
 * role only with Mention @everyone, @here and All Roles, otherwise only roles anyone may mention.
 */
export function pingsFor(member: GuildMember, channelId: string, content: MessageContent): MessageMentionOptions {
  if (member.permissionsIn(channelId).has('MentionEveryone')) return { parse: ['everyone', 'roles', 'users'] };
  const roles = mentionedRoles(content).filter((roleId) => member.guild.roles.cache.get(roleId)?.mentionable);
  return { parse: ['users'], roles };
}

/** The permissions the bot is missing to post a message in a channel. */
export const missingPostPermissions = (guild: Guild, channelId: string, content: MessageContent) =>
  missingBotPermissions(guild, channelId, [
    ...CUSTOM_MESSAGE_CHANNEL_PERMISSIONS,
    ...(uploadsOf(content).length > 0 ? UPLOAD_PERMISSIONS : cardPermissions(content)),
  ]);

/** Why the bot can't post in a channel, or the channel if it can. */
function channelProblem(guild: Guild, channelId: string, content: MessageContent, t: Translate): { error: string } | SendableChannels {
  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isSendable()) return { error: t('customMessages.post.missingChannel') };
  const missing = missingPostPermissions(guild, channelId, content);
  if (missing.length > 0) {
    return { error: t('customMessages.post.permissions', { channel: channelMention(channelId), permissions: formatPermissions(missing, t) }) };
  }
  return channel;
}

/**
 * Post the draft, so members see it: as a new message, or by editing the one that's posted. A message without a channel, which only buttons
 * show, just has its draft made the version they show. Pings follow what the member posting it may ping, and editing never pings.
 */
export async function postCustomMessage(guild: Guild, messageId: string, member: GuildMember, t: Translate): Promise<Outcome> {
  const outcome = await queue.run(guild.id, () => post(guild, messageId, member, t));
  if ('message' in outcome) recordChange({ guildId: guild.id, area: 'messages', action: 'posted', item: outcome.message.name });
  return outcome;
}

async function post(guild: Guild, messageId: string, member: GuildMember, t: Translate): Promise<Outcome> {
  const message = await getCustomMessage(messageId);
  if (message?.guildId !== guild.id) return { error: t('customMessages.notFound') };
  const problem = await postProblem(guild.id, message.draft);
  if (problem) return { error: t(`customMessages.problems.${problem}`) };

  if (!message.channelId) return { message: await publishDraft(message.id, message.draft, null) };
  const channel = channelProblem(guild, message.channelId, message.draft, t);
  if ('error' in channel) return channel;

  try {
    const payload = await buildVersion(guild, message, message.draft, false);
    const post = message.messageId ? await fetchPost(guild, message.channelId, message.messageId) : null;
    // The files are attached again, in place of the old ones, as pictures may have been added or taken out
    const posted = post
      ? await post.edit({ ...payload, attachments: [] })
      : await channel.send({ ...payload, allowedMentions: pingsFor(member, channel.id, message.draft) });
    const published = await publishDraft(message.id, message.draft, posted.id);
    await deleteUnusedFiles(guild.id);
    return { message: published };
  } catch (error) {
    logger.error(error, `Failed to post the custom message ${message.id} in guild ${guild.id}`);
    return { error: t('customMessages.post.failed') };
  }
}

/** Throw away the draft's changes, back to the posted version. */
export async function discardChanges(guildId: string, messageId: string, t: Translate): Promise<Outcome> {
  return queue.run(guildId, async () => {
    const message = await getCustomMessage(messageId);
    if (message?.guildId !== guildId) return { error: t('customMessages.notFound') };
    const discarded = await discardDraft(message);
    await deleteUnusedFiles(guildId);
    return { message: discarded };
  });
}

/**
 * Move a message to another channel, or to none, so only buttons show it. A posted one moves right away: the posted version is posted there,
 * without pinging anyone again, and only then is the old one deleted. If it can't be posted there, nothing changes, which is logged.
 */
export async function moveCustomMessage(guild: Guild, messageId: string, channelId: string | null) {
  return queue.run(guild.id, async () => {
    const message = await getCustomMessage(messageId);
    if (message?.guildId !== guild.id || message.channelId === channelId) return;

    let postId: string | null = null;
    if (channelId && message.published && message.messageId) {
      try {
        const channel = guild.channels.cache.get(channelId);
        if (!channel?.isSendable() || missingPostPermissions(guild, channelId, message.published).length > 0) {
          throw new Error(`Can't post in the channel ${channelId}`);
        }
        postId = (await channel.send({ ...(await buildVersion(guild, message, message.published, false)), allowedMentions: { parse: [] } })).id;
      } catch (error) {
        logger.error(error, `Failed to move the custom message ${message.id} in guild ${guild.id}`);
        return;
      }
    }
    await takeDown(guild, message);
    await updateCustomMessage(message.id, { channelId, messageId: postId });
  });
}

/** Why a message can't move to a channel, or null if it can: the bot has to be able to attach the uploads of the posted version there. */
export async function moveRefusal(guild: Guild, messageId: string, channelId: string, t: Translate) {
  const message = await getCustomMessage(messageId);
  if (!message?.published || !message.messageId) return null;
  const missing = missingPostPermissions(guild, channelId, message.published);
  return missing.length > 0 ? t('customMessages.post.permissions', { channel: channelMention(channelId), permissions: formatPermissions(missing, t) }) : null;
}

/**
 * Delete a message, with the uploads nothing else uses. Read again first, as a post or move may have finished meanwhile.
 * @param keepPost Whether its post stays in the channel, where it keeps its pictures but can't be changed anymore.
 */
export async function removeCustomMessage(guild: Guild, messageId: string, keepPost: boolean) {
  return queue.run(guild.id, async () => {
    const message = await getCustomMessage(messageId);
    if (message?.guildId !== guild.id) return;
    if (!keepPost) await takeDown(guild, message);
    await deleteCustomMessage(message.id);
    await deleteUnusedFiles(guild.id);
  });
}

/** Set the color bar of every box of a message's draft, putting one around everything when it has none, or take it away with null. */
export async function setDraftColor(guildId: string, messageId: string, color: number | null) {
  return queue.run(guildId, async () => {
    const message = await getCustomMessage(messageId);
    if (message?.guildId === guildId) await saveDraft(message.id, withColor(message.draft, color));
  });
}
