import { userMention, type GuildMember } from 'discord.js';

import type { Tag } from 'database/tags';

import { DiscordLimits } from 'utility/discordLimits';
import { blocksOf, countComponents, isBox, MAX_MESSAGE_COMPONENTS, newId, type MessageContent } from 'utility/messages/content';
import { buildVersion, pingsFor } from 'utility/messages/manage';
import type { ResponsePayload } from 'utility/response';

/** How many tags a server can have. */
export const MAX_TAGS = 50;
/** As long as a command's option can be, so a tag reads like one. */
export const MAX_TAG_LENGTH = 32;
/** A tag's text can be as long as a message's texts together. */
export const MAX_TAG_TEXT_LENGTH = DiscordLimits.messageTextLength;
/** What a tag's buttons have in their custom IDs in place of a custom message's ID, followed by the tag's. */
export const TAG_MESSAGE_ID = 'tag-';

/** Letters, numbers, - and _, like Discord's own command names. */
const TAG_PATTERN = /^[\p{L}\p{N}_-]+$/u;

/** A tag's name as it's kept, lowercase without spaces around it, or null if it can't be one. Spaces in between become -, as people type them. */
export function asTagName(text: string): string | null {
  const name = text.trim().toLowerCase().replace(/\s+/g, '-');
  return name.length > 0 && name.length <= MAX_TAG_LENGTH && TAG_PATTERN.test(name) ? name : null;
}

/** Tag names for suggestions: the ones that start with what's typed first, then the ones that have it somewhere else. */
export function matchingTags(names: string[], typed: string) {
  const search = typed.trim().toLowerCase();
  return [...names.filter((name) => name.startsWith(search)), ...names.filter((name) => !name.startsWith(search) && name.includes(search))];
}

/** What a new tag written in Discord posts: its text in a box. */
export const textContent = (text: string): MessageContent => ({
  parts: [{ id: newId(), type: 'box', color: null, spoiler: false, blocks: [{ id: newId(), type: 'text', text, accessory: null }] }],
});

/** The text of a tag that's only a text, which can be changed in Discord, or null when the dashboard made it more than that. */
export function tagTextOf(content: MessageContent): string | null {
  const blocks = blocksOf(content);
  const [block] = blocks;
  return blocks.length === 1 && block?.type === 'text' && !block.accessory ? block.text : null;
}

/** The content with its only text changed, in the box it's in, or a new one of only that text when it's more than a text. */
export function withTagText(content: MessageContent, text: string): MessageContent {
  if (tagTextOf(content) === null) return textContent(text);
  return {
    parts: content.parts.map((part) =>
      isBox(part)
        ? { ...part, blocks: part.blocks.map((block) => (block.type === 'text' ? { ...block, text } : block)) }
        : part.type === 'text'
          ? { ...part, text }
          : part,
    ),
  };
}

/** The content with a mention of whoever it's for above it, when there's room for one more text. */
function withMention(content: MessageContent, userId: string): MessageContent {
  if (countComponents(content) >= MAX_MESSAGE_COMPONENTS) return content;
  return { parts: [{ id: newId(), type: 'text', text: userMention(userId), accessory: null }, ...content.parts] };
}

/**
 * What a tag posts, for someone if it's posted for them. Pings follow what the member using it may ping, and members can always be pinged,
 * so whoever it's for is.
 */
export async function buildTag(tag: Tag, member: GuildMember, channelId: string, forUserId: string | null): Promise<ResponsePayload> {
  const content = forUserId ? withMention(tag.content, forUserId) : tag.content;
  const payload = await buildVersion(member.guild, { id: `${TAG_MESSAGE_ID}${tag.id}`, guildId: tag.guildId }, content, false);
  return { ...payload, allowedMentions: pingsFor(member, channelId, tag.content) };
}
