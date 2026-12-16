import { ChannelType, type Guild } from 'discord.js';

import { botEmojis, serverEmojis } from 'utility/emojis';

/** A channel, role or emoji of a server, by its name. */
export interface Named {
  id: string;
  name: string;
}

/** What a text can mention, by name. */
export interface MentionTargets {
  channels: Named[];
  roles: Named[];
  emojis: (Named & { animated: boolean })[];
}

/**
 * The channels, roles and emojis of a server that a text can mention, with the bot's own icons, which it can use anywhere. Threads change
 * too often, and categories can't be clicked.
 */
export function mentionTargets(guild: Guild): MentionTargets {
  return {
    channels: guild.channels.cache.filter((channel) => !channel.isThread() && channel.type !== ChannelType.GuildCategory).map(({ id, name }) => ({ id, name })),
    // Not @everyone, whose mention is written as text anyway
    roles: guild.roles.cache.filter((role) => role.id !== guild.id).map(({ id, name }) => ({ id, name })),
    emojis: [...serverEmojis(guild).map((emoji) => ({ id: emoji.id, name: emoji.name, animated: emoji.animated })), ...botEmojis()],
  };
}

/** The emojis a server's buttons and role menus can have: its own, and the bot's, which it can use anywhere. */
export const usableEmojis = (guild: Guild) => [...serverEmojis(guild), ...botEmojis(true)];

/** Parts of a text that are left alone: code, mentions and emojis already written out, and placeholders, whose styles have colons. */
const PROTECTED = /(```[\s\S]*?```|`[^`\n]*`|<[^<>\s]+>|\{[\w.:]+\})/;
/** A letter, digit or underscore, which can't come right before a mention, like in an email, or right after one, which would be a longer name. */
const WORD = /[\p{L}\p{N}_]/u;
const NAME_END = /[\p{L}\p{N}_-]/u;

/** The longest name that the text has at a position, ending where a word does, preferring the exact case. */
function nameAt(text: string, position: number, items: Named[]): Named | null {
  const sorted = [...items].sort((a, b) => b.name.length - a.name.length);
  for (const exact of [true, false]) {
    for (const item of sorted) {
      if (!item.name) continue;
      const candidate = text.slice(position, position + item.name.length);
      const matches = exact ? candidate === item.name : candidate.toLowerCase() === item.name.toLowerCase();
      const next = text[position + item.name.length];
      if (matches && (next === undefined || !NAME_END.test(next))) return item;
    }
  }
  return null;
}

const emojiOf = (emoji: MentionTargets['emojis'][number]) => `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}>`;

/** Turn the names in a part of the text that isn't protected into mentions. */
function convertPart(part: string, targets: MentionTargets): string {
  let result = '';
  let index = 0;
  while (index < part.length) {
    const char = part[index]!;
    const before = part[index - 1];
    const startsWord = before === undefined || !WORD.test(before);

    if ((char === '#' || char === '@') && startsWord) {
      const item = nameAt(part, index + 1, char === '#' ? targets.channels : targets.roles);
      if (item) {
        result += char === '#' ? `<#${item.id}>` : `<@&${item.id}>`;
        index += 1 + item.name.length;
        continue;
      }
    }
    if (char === ':') {
      const match = /^:([\w~]{2,32}):/.exec(part.slice(index));
      const name = match?.[1];
      const emoji = name && (targets.emojis.find((e) => e.name === name) ?? targets.emojis.find((e) => e.name.toLowerCase() === name.toLowerCase()));
      if (emoji) {
        result += emojiOf(emoji);
        index += match[0].length;
        continue;
      }
    }
    result += char;
    index += 1;
  }
  return result;
}

/** Turn `#channel`, `@role` and `:emoji:` written by name into real ones, as popups don't do that like the chat box does. */
export function namesToMentions(text: string, targets: MentionTargets): string {
  return text
    .split(PROTECTED)
    .map((part, index) => (index % 2 === 1 ? part : convertPart(part, targets)))
    .join('');
}

const MENTION = /<#(\d+)>|<@&(\d+)>|<a?:(\w+):(\d+)>/g;
const withPrefix = (prefix: string, item: Named | undefined) => item && `${prefix}${item.name}`;
const withColons = (item: Named | undefined) => item && `:${item.name}:`;

/**
 * Turn mentions back into names, to edit the text in a popup. Each one only where its name turns back into the same mention,
 * so a name two channels share, or one that runs into the text after it, keeps its ID instead of pointing somewhere else.
 */
export function mentionsToNames(text: string, targets: MentionTargets): string {
  let result = text;
  for (const match of [...text.matchAll(MENTION)].reverse()) {
    const [whole, channelId, roleId, , emojiId] = match;
    const name = channelId
      ? withPrefix(
          '#',
          targets.channels.find((channel) => channel.id === channelId),
        )
      : roleId
        ? withPrefix(
            '@',
            targets.roles.find((role) => role.id === roleId),
          )
        : withColons(targets.emojis.find((emoji) => emoji.id === emojiId));
    if (!name) continue;
    const candidate = result.slice(0, match.index) + name + result.slice(match.index + whole.length);
    if (namesToMentions(candidate, targets) === namesToMentions(result, targets)) result = candidate;
  }
  return result;
}
