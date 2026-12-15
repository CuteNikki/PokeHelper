import type { ServerAnswer } from 'bot/api';

/**
 * Turns #channel, @role and :emoji: written by name into mentions for the preview, like the bot does when a message is saved. What's sent
 * to the bot keeps the names.
 */

interface Named {
  id: string;
  name: string;
}

/** Parts that are left alone: code, what's already a mention, and placeholders, whose styles have colons. */
const PROTECTED = /(```[\s\S]*?```|`[^`\n]*`|<[^<>\s]+>|\{[\w.:]+\})/;

/** The longest names first, so #general-chat isn't read as #general. */
function nameFinder(prefix: string, items: Named[]) {
  const names = items.map((item) => RegExp.escape(item.name)).toSorted((a, b) => b.length - a.length);
  if (names.length === 0) return null;
  // Not in the middle of a word, like in an email
  return new RegExp(`(?<![\\p{L}\\p{N}_])${prefix}(${names.join('|')})(?![\\p{L}\\p{N}_-])`, 'giu');
}

/** By its exact name if there is one, as two can differ only in case. */
const byName = <T extends Named>(items: T[], name: string) =>
  items.find((item) => item.name === name) ?? items.find((item) => item.name.toLowerCase() === name.toLowerCase());

function replaceNames<T extends Named>(text: string, finder: RegExp | null, items: T[], mention: (item: T) => string) {
  if (!finder) return text;
  return text.replace(finder, (match, name: string) => {
    const item = byName(items, name);
    return item ? mention(item) : match;
  });
}

export function namesToMentions(text: string, { channels, roles, emojis }: ServerAnswer) {
  if (!/[#@:]/.test(text)) return text;
  const replacements: ((part: string) => string)[] = [
    (part) => replaceNames(part, nameFinder('#', channels), channels, ({ id }) => `<#${id}>`),
    (part) => replaceNames(part, nameFinder('@', roles), roles, ({ id }) => `<@&${id}>`),
    (part) => replaceNames(part, /:([\w~]{2,32}):/g, emojis, ({ id, name, animated }) => `<${animated ? 'a' : ''}:${name}:${id}>`),
  ];
  // Split again for each, as what one of them wrote is left alone by the next
  return replacements.reduce(
    (result, replace) =>
      result
        .split(PROTECTED)
        .map((part, index) => (index % 2 === 1 ? part : replace(part)))
        .join(''),
    text,
  );
}
