import { createHash } from 'node:crypto';

import { type Guild, messageLink } from 'discord.js';

import type { Access } from 'api/access';
import { checkPostChannel, checkRoles } from 'api/checks';
import { asDraftInput, asFields, asSnowflake, asText, checkShownMessages, mapTexts, orNull, withButtonEmojis } from 'api/content';
import { ApiError } from 'api/error';
import type {
  ApiErrorCode,
  CustomMessageAnswer,
  CustomMessageCreateAnswer,
  CustomMessagesAnswer,
  CustomMessageState,
  CustomMessageStatus,
  UploadedPicture,
} from 'api/types';
import { customMessagesOf } from 'api/welcome';

import {
  countCustomMessages,
  createCustomMessage,
  createMessageFile,
  type CustomMessage,
  getCustomMessage,
  getCustomMessages,
  getMessageFile,
  getMessageFileInfo,
  hasUnpostedChanges,
  unusedFileSize,
} from 'database/customMessages';
import { ensureGuild } from 'database/guild';

import { DiscordLimits } from 'utility/discordLimits';
import { MINUTE, SECOND } from 'utility/duration';
import { getTranslate } from 'utility/i18next';
import {
  buttonsOf,
  contentProblem,
  type ContentProblem,
  hasBotButtons,
  MAX_CUSTOM_MESSAGES,
  MAX_MESSAGE_FILES,
  MAX_NAME_LENGTH,
  type MessageContent,
  uploadsOf,
} from 'utility/messages/content';
import { discardChanges, missingPostPermissions, moveCustomMessage, postCustomMessage, removeCustomMessage, replaceDraft } from 'utility/messages/manage';
import { pictureType } from 'utility/messages/pictureType';
import { takeBurst } from 'utility/rateLimit';
import { mentionsToNames, namesToMentions } from 'utility/welcome/mentions';

/** Posting a message: a few in a row, but not enough to flood a channel. */
const POST_LIMIT = { uses: 5, window: 30 * SECOND };
/** Uploading pictures: enough for a message full of them, twice. */
const UPLOAD_LIMIT = { uses: 2 * MAX_MESSAGE_FILES, window: 5 * MINUTE };
/** How big uploads that aren't in a message yet can be together, as they're kept a while. */
const MAX_UNUSED_SIZE = 5 * DiscordLimits.uploadSize;
/** File systems don't take longer ones, so a file doesn't have one. */
const MAX_FILE_NAME_LENGTH = 255;

const invalid = () => new ApiError('invalid');

/** The message's name, which it can't be without. */
function asName(value: unknown) {
  const name = asText(MAX_NAME_LENGTH)(value).trim();
  if (!name) throw invalid();
  return name;
}

/** Only by what can be changed on the page, not by when it was posted. */
const versionOf = ({ name, channelId, draft }: CustomMessage) =>
  createHash('sha256')
    .update(JSON.stringify([name, channelId, draft]))
    .digest('hex');

function stateOf(message: CustomMessage): CustomMessageState {
  if (!message.published) return 'draft';
  if (message.channelId && !message.messageId) return 'gone';
  return hasUnpostedChanges(message) ? 'changed' : 'posted';
}

function statusOf(guild: Guild, message: CustomMessage): CustomMessageStatus {
  const { channelId, messageId, draft } = message;
  const problem = (() => {
    if (!channelId) return null;
    if (!guild.channels.cache.has(channelId)) return 'channelGone';
    return missingPostPermissions(guild, channelId, draft).length > 0 ? 'permissions' : null;
  })();
  return { state: stateOf(message), problem, url: channelId && messageId ? messageLink(channelId, messageId, guild.id) : null };
}

export async function getCustomMessageList({ guild }: Access): Promise<CustomMessagesAnswer> {
  return {
    messages: (await getCustomMessages(guild.id)).map((message) => ({
      id: message.id,
      name: message.name,
      channelId: message.channelId,
      ...statusOf(guild, message),
    })),
    limits: { messages: MAX_CUSTOM_MESSAGES, name: MAX_NAME_LENGTH },
  };
}

export async function createCustomMessageHere({ guild }: Access, body: unknown): Promise<CustomMessageCreateAnswer> {
  const input = asFields(body);
  const name = asName(input.name);
  const channelId = orNull(asSnowflake)(input.channelId);
  checkPostChannel(guild, channelId, null);
  await ensureGuild(guild.id);
  if ((await countCustomMessages(guild.id)) >= MAX_CUSTOM_MESSAGES) throw new ApiError('limit');
  const { id } = await createCustomMessage(guild.id, name, channelId);
  return { id };
}

/** The server's message with that ID. */
async function load(guild: Guild, messageId: string): Promise<CustomMessage> {
  const message = await getCustomMessage(messageId);
  if (message?.guildId !== guild.id) throw new ApiError('gone');
  return message;
}

export async function getCustomMessagePage({ guild }: Access, messageId: string): Promise<CustomMessageAnswer> {
  const [message, files, customMessages] = await Promise.all([load(guild, messageId), getMessageFileInfo(guild.id), customMessagesOf(guild)]);
  return {
    id: message.id,
    settings: { name: message.name, channelId: message.channelId, content: mapTexts(message.draft, mentionsToNames, guild) },
    version: versionOf(message),
    status: statusOf(guild, message),
    hasBotButtons: message.published !== null && hasBotButtons(message.published),
    uploads: uploadsOf(message.draft).flatMap((id) => files.get(id) ?? []),
    customMessages,
    limits: { name: MAX_NAME_LENGTH, uploads: MAX_MESSAGE_FILES, uploadSize: DiscordLimits.uploadSize },
    now: Date.now(),
  };
}

const CONTENT_ERRORS: Record<ContentProblem, ApiErrorCode> = {
  empty: 'empty',
  components: 'tooMany',
  text: 'tooLong',
  missingFiles: 'upload',
  files: 'uploads',
  fileSize: 'uploads',
};

const sizesOf = (files: Map<string, UploadedPicture>) => new Map([...files].map(([id, { size }]) => [id, size]));

/** The roles the buttons give or take. */
const rolesOf = (content: MessageContent) => buttonsOf(content).flatMap(({ action }) => (action.type === 'role' ? [action.roleId] : []));

export async function saveCustomMessagePage(access: Access, messageId: string, body: unknown): Promise<CustomMessageAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asText(64)(input.version);
  const sent = asFields(input.settings);
  const name = asName(sent.name);
  const channelId = orNull(asSnowflake)(sent.channelId);
  const [message, files, customMessages] = await Promise.all([load(guild, messageId), getMessageFileInfo(guild.id), customMessagesOf(guild)]);
  if (versionOf(message) !== version) throw new ApiError('outdated');

  // Names are turned into mentions, which are longer, so it's checked again after
  const content = withButtonEmojis(
    mapTexts(asDraftInput(new Set(files.keys()))(sent.content), namesToMentions, guild),
    guild.emojis.cache.values(),
    message.draft,
  );
  const problem = contentProblem(content, sizesOf(files));
  if (problem && problem !== 'empty') throw new ApiError(CONTENT_ERRORS[problem]);
  checkRoles(access, rolesOf(content), rolesOf(message.draft));
  checkShownMessages(content, message.draft, customMessages);

  checkPostChannel(guild, channelId, message.channelId);
  // A posted one moves right away, with its pictures
  const isMoving = channelId !== message.channelId;
  if (isMoving && channelId && message.messageId && message.published && missingPostPermissions(guild, channelId, message.published).length > 0) {
    throw new ApiError('channel');
  }

  if (!(await replaceDraft(guild.id, message.id, { name, content }, (saved) => versionOf(saved) === version))) throw new ApiError('outdated');
  if (isMoving) {
    await moveCustomMessage(guild, message.id, channelId);
    // It stays where it was when Discord didn't take it, which is logged there
    if ((await load(guild, message.id)).channelId !== channelId) throw new ApiError('postFailed');
  }
  return getCustomMessagePage(access, message.id);
}

/** Post the saved draft, or update the message that's posted with it. */
export async function postCustomMessageHere(access: Access, messageId: string): Promise<CustomMessageAnswer> {
  const { guild, member } = access;
  const message = await load(guild, messageId);
  const problem = contentProblem(message.draft, sizesOf(await getMessageFileInfo(guild.id)));
  if (problem) throw new ApiError(CONTENT_ERRORS[problem]);
  if (statusOf(guild, message).problem) throw new ApiError('channel');
  if (takeBurst(`custom-message-post:${guild.id}:${member.id}`, POST_LIMIT) !== null) throw new ApiError('tooFast');

  // What else goes wrong is Discord's doing, and the dashboard has its own words for it
  const result = await postCustomMessage(guild, message.id, member, getTranslate(guild.preferredLocale));
  if ('error' in result) throw new ApiError('postFailed');
  return getCustomMessagePage(access, message.id);
}

/** Go back to what members see. */
export async function discardCustomMessageChanges(access: Access, messageId: string): Promise<CustomMessageAnswer> {
  const { guild } = access;
  const message = await load(guild, messageId);
  await discardChanges(guild.id, message.id, getTranslate(guild.preferredLocale));
  return getCustomMessagePage(access, message.id);
}

/** Delete a message. Its post goes too, unless `post` is `keep`. */
export async function removeCustomMessageHere({ guild }: Access, messageId: string, post: string | null): Promise<null> {
  if (post !== null && post !== 'keep') throw invalid();
  await removeCustomMessage(guild, (await load(guild, messageId)).id, post === 'keep');
  return null;
}

/** Keep a picture for a message. One that doesn't end up in any is deleted again after a while. */
export async function uploadPicture({ guild, member }: Access, name: string | null, data: Uint8Array<ArrayBuffer>): Promise<UploadedPicture> {
  if (data.byteLength > DiscordLimits.uploadSize) throw new ApiError('uploads');
  // By what's in it, not by what it's said to be
  const type = pictureType(data);
  if (!type) throw new ApiError('notPicture');
  if (takeBurst(`picture-upload:${guild.id}:${member.id}`, UPLOAD_LIMIT) !== null) throw new ApiError('tooFast');
  await ensureGuild(guild.id);
  if ((await unusedFileSize(guild.id)) + data.byteLength > MAX_UNUSED_SIZE) throw new ApiError('tooFast');
  // Discord goes by the ending, so it has the one of its type
  const plain =
    (name ?? '')
      .replace(/\.\w+$/, '')
      .replaceAll(/[^\p{L}\p{N} _.-]/gu, '')
      .trim() || 'picture';
  return createMessageFile(guild.id, {
    name: `${plain.slice(0, MAX_FILE_NAME_LENGTH - type.extension.length)}${type.extension}`,
    contentType: type.contentType,
    data,
  });
}

/** An uploaded picture itself. */
export async function showPicture({ guild }: Access, id: string): Promise<Response> {
  const file = await getMessageFile(guild.id, id);
  if (!file) throw new ApiError('gone');
  return new Response(file.data, { headers: { 'Content-Type': file.contentType } });
}
