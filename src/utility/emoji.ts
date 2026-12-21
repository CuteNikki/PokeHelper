import { type Client, Events, formatEmoji, GatewayDispatchEvents, type GatewayDispatchPayload, type GuildEmoji } from 'discord.js';

/** Long enough for a server emoji typed in full, like `<a:name:id>`. */
export const MAX_EMOJI_LENGTH = 64;

/** A custom emoji, as much of it as the bot needs. */
export interface CustomEmoji {
  id: string;
  name: string | null;
  animated: boolean | null;
}

// A single emoji, with its skin tone and joined emoji like 👩‍🚀, a flag, or a keycap like 1️⃣
const UNICODE_EMOJI = /^(?:\p{RI}\p{RI}|[#*0-9]️?⃣|\p{Extended_Pictographic}️?\p{EMod}?(?:‍\p{Extended_Pictographic}️?\p{EMod}?)*)$/u;
const CUSTOM_EMOJI = /^<a?:\w{2,32}:(\d{17,20})>$/;

/** The ID of a custom emoji written in full, like `<a:name:id>`, or null if it isn't one. */
export const customEmojiId = (text: string) => CUSTOM_EMOJI.exec(text)?.[1] ?? null;
/** The name of a custom emoji written in full, or null if it isn't one. */
export const customEmojiName = (text: string) => (CUSTOM_EMOJI.test(text) ? text.split(':')[1]! : null);

let isLockedId: (id: string) => boolean = () => false;

/**
 * Note emojis being locked or unlocked in the cache, and tell the bot with {@link Events.GuildEmojiUpdate}. discord.js does neither: it
 * only updates an emoji when its name or roles change. Read from the packet before discord.js handles it, while the cache is as it was.
 */
function onPacket(client: Client, packet: GatewayDispatchPayload) {
  if (packet.t !== GatewayDispatchEvents.GuildEmojisUpdate) return;
  const guild = client.guilds.cache.get(packet.d.guild_id);
  for (const { id, available } of packet.d.emojis) {
    const emoji = id ? guild?.emojis.cache.get(id) : undefined;
    if (!emoji || available === undefined || emoji.available === available) continue;
    const before = Object.assign(Object.create(Object.getPrototypeOf(emoji) as object) as GuildEmoji, emoji);
    emoji.available = available;
    client.emit(Events.GuildEmojiUpdate, before, emoji);
  }
}

/** Look up from now on whether server emojis are locked in the bot's cache, and keep that up to date. */
export const trackEmojiLocks = (client: Client) => {
  isLockedId = (id) => client.emojis.cache.get(id)?.available === false;
  client.on(Events.Raw as never, (packet: GatewayDispatchPayload) => onPacket(client, packet));
};
/**
 * Whether an emoji is one of a server's that's locked, since the server lost the boosts it needs. Nobody can use it then, not even the
 * bot, so it's left out of what's posted, until the server gets them back. Settings keep it.
 */
export const isLockedEmoji = (emoji: string) => {
  const id = customEmojiId(emoji);
  return id !== null && isLockedId(id);
};
/** The emoji, or null when there's none or it's locked. */
export const usableEmoji = (emoji: string | null) => (emoji && !isLockedEmoji(emoji) ? emoji : null);

/**
 * Turn what was typed into an emoji: a normal one like 🔴, or one of the server's by name, like `:valor:` or `valor`, or null.
 * Emoji from other servers aren't accepted, as they can't be typed in a popup and the bot may not be able to use them.
 */
export function parseEmoji(input: string, emojis: Iterable<CustomEmoji>): string | null {
  const text = input.trim();
  if (UNICODE_EMOJI.test(text)) return text;

  const list = [...emojis];
  const format = (emoji: CustomEmoji) => formatEmoji({ id: emoji.id, name: emoji.name ?? undefined, animated: Boolean(emoji.animated) });

  const id = customEmojiId(text);
  if (id) {
    const emoji = list.find((candidate) => candidate.id === id);
    return emoji ? format(emoji) : null;
  }

  const name = text.replace(/^:|:$/g, '');
  const emoji = list.find((candidate) => candidate.name === name) ?? list.find((candidate) => candidate.name?.toLowerCase() === name.toLowerCase());
  return emoji ? format(emoji) : null;
}
