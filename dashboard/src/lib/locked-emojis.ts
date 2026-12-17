import type { RoleMenuSettings } from 'bot/api';

import type { MessageData } from '@/lib/placeholders';

type Emojis = Pick<MessageData['server'], 'emojis'>;

const CUSTOM_EMOJI = /^<a?:(\w+):(\d+)>$/;

/**
 * The server's emoji that an emoji is, when it's locked since the server lost the boosts it needs. Discord takes it nowhere the bot posts,
 * so the bot leaves it out until the boosts are back, the same as here. The settings keep it.
 */
export function lockedEmoji(emoji: string | null, { emojis }: Emojis) {
  const id = emoji && CUSTOM_EMOJI.exec(emoji)?.[2];
  return (id && emojis.find((own) => own.id === id && own.isLocked)) || null;
}

/** The emoji as the bot posts it: null for a locked one. */
export const usableEmoji = (emoji: string | null, server: Emojis) => (emoji && !lockedEmoji(emoji, server) ? emoji : null);

/** The same key for an emoji with or without its variation selector, as Discord leaves it out in reactions, like the bot's emojiKey. */
const keyOf = (emoji: string) => CUSTOM_EMOJI.exec(emoji)?.[2] ?? emoji.replaceAll('\uFE0F', '');

/** What locked emojis are shown as in a menu: numbers, then letters, the same as the bot's. */
const STAND_INS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟', ...('🇦🇧🇨🇩🇪🇫🇬🇭🇮🇯🇰🇱🇲🇳🇴🇵'.match(/\p{RI}/gu) ?? [])];

/** A menu's roles with what they're picked with right now: a locked emoji as another one of its own, like the bot's withShownEmojis. */
export function withShownEmojis(roles: RoleMenuSettings['roles'], server: Emojis): RoleMenuSettings['roles'] {
  const locked = [...new Set(roles.map((role) => role.emoji).filter((emoji) => lockedEmoji(emoji, server)))];
  if (locked.length === 0) return roles;
  const used = new Set(roles.map((role) => keyOf(role.emoji)));
  const free = STAND_INS.filter((emoji) => !used.has(keyOf(emoji)));
  const shown = new Map(locked.map((emoji, index) => [emoji, free[index] ?? emoji]));
  return roles.map((role) => ({ ...role, emoji: shown.get(role.emoji) ?? role.emoji }));
}
