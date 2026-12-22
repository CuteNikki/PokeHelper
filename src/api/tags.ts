import { createHash } from 'node:crypto';

import type { Guild } from 'discord.js';

import type { Access } from 'api/access';
import { checkRoles } from 'api/checks';
import { asBoolean, asDraftInput, asFields, asText, buttonRolesOf, checkShownMessages, mapTexts, withButtonEmojis } from 'api/content';
import { cardsAnswer } from 'api/cardsAnswer';
import { CONTENT_ERRORS, sizesOf } from 'api/customMessages';
import { ApiError } from 'api/error';
import type { ApiErrorCode, TagAnswer, TagCreateAnswer, TagsAnswer } from 'api/types';
import { customMessagesOf } from 'api/welcome';

import { deleteUnusedFiles, getMessageFileInfo } from 'database/customMessages';
import { isUniqueViolation } from 'database/errors';
import { getFeatureSwitches } from 'database/features';
import { ensureGuild } from 'database/guild';
import { countTags, createTag, getTag, getTags, type Tag } from 'database/tags';

import { DiscordLimits } from 'utility/discordLimits';
import { guildTranslate } from 'utility/i18next';
import { contentProblem, MAX_MESSAGE_FILES, uploadsOf } from 'utility/messages/content';
import { removeTagHere, saveTag, TagError, type TagProblem } from 'utility/tagCommands';
import { asTagName, MAX_TAG_LENGTH, MAX_TAG_TEXT_LENGTH, MAX_TAGS, tagTextOf, textContent } from 'utility/tags';
import { mentionsToNames, namesToMentions, usableEmojis } from 'utility/welcome/mentions';

const invalid = () => new ApiError('invalid');

/** A tag's name as the page sends it. The page only lets through what a name can be. */
function asName(value: unknown) {
  const name = asTagName(asText(MAX_TAG_LENGTH)(value));
  if (!name) throw invalid();
  return name;
}

/** Only by what can be changed on the page. */
const versionOf = ({ name, content, commandId }: Tag) =>
  createHash('sha256')
    .update(JSON.stringify([name, content, commandId]))
    .digest('hex');

const TAG_ERRORS = { nameTaken: 'tagTaken', commandTaken: 'tagCommandTaken', commandFailed: 'tagCommandFailed' } as const satisfies Record<
  TagProblem,
  ApiErrorCode
>;

/** Run a change that names a tag, which fails when another tag of the server has that name, or its command can't be made. */
async function withName<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof TagError) throw new ApiError(TAG_ERRORS[error.problem]);
    throw isUniqueViolation(error) ? new ApiError('tagTaken') : error;
  }
}

export async function getTagList({ guild }: Access): Promise<TagsAnswer> {
  const [tags, { tagsEnabled }] = await Promise.all([getTags(guild.id), getFeatureSwitches(guild.id)]);
  return {
    enabled: tagsEnabled,
    tags: tags.map((tag) => ({ id: tag.id, name: tag.name, isText: tagTextOf(tag.content) !== null, hasCommand: tag.commandId !== null })),
    limits: { tags: MAX_TAGS, name: MAX_TAG_LENGTH, text: MAX_TAG_TEXT_LENGTH },
  };
}

export async function createTagHere({ guild }: Access, body: unknown): Promise<TagCreateAnswer> {
  const input = asFields(body);
  const name = asName(input.name);
  const text = asText(MAX_TAG_TEXT_LENGTH)(input.text).trim();
  if (!text) throw invalid();
  await ensureGuild(guild.id);
  if ((await countTags(guild.id)) >= MAX_TAGS) throw new ApiError('limit');
  const { id } = await withName(() => createTag(guild.id, name, textContent(text)));
  return { id };
}

/** The server's tag with that ID. */
async function load(guild: Guild, tagId: string): Promise<Tag> {
  const tag = await getTag(tagId);
  if (tag?.guildId !== guild.id) throw new ApiError('gone');
  return tag;
}

export async function getTagPage({ guild }: Access, tagId: string): Promise<TagAnswer> {
  const [tag, files, customMessages] = await Promise.all([load(guild, tagId), getMessageFileInfo(guild.id), customMessagesOf(guild)]);
  return {
    id: tag.id,
    settings: { name: tag.name, hasCommand: tag.commandId !== null, content: mapTexts(tag.content, mentionsToNames, guild) },
    version: versionOf(tag),
    uploads: uploadsOf(tag.content).flatMap((id) => files.get(id) ?? []),
    customMessages,
    cards: cardsAnswer(['custom'], guildTranslate(guild)),
    limits: { name: MAX_TAG_LENGTH, uploads: MAX_MESSAGE_FILES, uploadSize: DiscordLimits.uploadSize },
    now: Date.now(),
  };
}

/** Save a tag, which is what /tag posts right away. Unlike a custom message, it can't be empty, as there's no draft to post later. */
export async function saveTagPage(access: Access, tagId: string, body: unknown): Promise<TagAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asText(64)(input.version);
  const sent = asFields(input.settings);
  const name = asName(sent.name);
  const hasCommand = asBoolean(sent.hasCommand);
  const [tag, files, customMessages] = await Promise.all([load(guild, tagId), getMessageFileInfo(guild.id), customMessagesOf(guild)]);
  if (versionOf(tag) !== version) throw new ApiError('outdated');

  // Names are turned into mentions, which are longer, so it's checked after
  const content = withButtonEmojis(mapTexts(asDraftInput(new Set(files.keys()))(sent.content), namesToMentions, guild), usableEmojis(guild), tag.content);
  const problem = contentProblem(content, sizesOf(files));
  if (problem) throw new ApiError(CONTENT_ERRORS[problem]);
  checkRoles(access, buttonRolesOf(content), buttonRolesOf(tag.content));
  checkShownMessages(content, tag.content, customMessages);

  await withName(() => saveTag(guild, tag, { name, content, hasCommand }));
  await deleteUnusedFiles(guild.id);
  return getTagPage(access, tag.id);
}

export async function removeTag({ guild }: Access, tagId: string): Promise<null> {
  await removeTagHere(guild, await load(guild, tagId));
  await deleteUnusedFiles(guild.id);
  return null;
}
