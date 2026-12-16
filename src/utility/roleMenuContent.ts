import type { RoleMenuStyle, SlotContent, SlotName } from 'api/types';

import type { RoleMenu } from 'database/roleMenu';

import { DiscordLimits } from 'utility/discordLimits';
import type { Translate } from 'utility/i18next';
import { blocksOf } from 'utility/messages/content';
import { asSlotContent, HEAD_TEXT_ID, headDefaultTexts, inBox, slotOf, textOf, withText } from 'utility/messages/slots';
import { shorten } from 'utility/text';

/** What a menu has to have: the list that says which emoji is which role, and the buttons to pick them with, which reactions don't need. */
export const ROLE_MENU_SLOTS: Record<RoleMenuStyle, readonly SlotName[]> = { buttons: ['roleList', 'roleButtons'], reactions: ['roleList'] };

/** What the buttons staff add to a menu have in their custom IDs in place of a custom message's ID, followed by the menu's. */
export const ROLE_MENU_MESSAGE_ID = 'rolemenu-';

/** How much of a message's length a role takes in the list besides its emoji: its mention, with up to 20 digits, a space and a line break. */
export const ROLE_ROOM = 26;
/** What's kept free for the default texts and the note that a menu is turned off, in any language. */
const DEFAULTS_ROOM = 250;
/** How long the texts of a menu without roles can be together. */
export const MAX_MENU_TEXT = DiscordLimits.messageTextLength - DEFAULTS_ROOM;
/** How long the texts of a menu can be together, so the list of its roles still fits. */
export const roleMenuTextLength = (roles: Pick<RoleMenu['roles'][number], 'emoji'>[]) =>
  roles.reduce((room, { emoji }) => room - emoji.length - ROLE_ROOM, MAX_MENU_TEXT);

export const defaultRoleMenuContent = (style: RoleMenuStyle): SlotContent =>
  inBox([textOf(HEAD_TEXT_ID.title), textOf(HEAD_TEXT_ID.description), ...ROLE_MENU_SLOTS[style].map(slotOf)]);

/** What the texts that weren't changed say, by their IDs. */
export const roleMenuDefaultTexts = (style: RoleMenuStyle, t: Translate) => ({
  ...headDefaultTexts(t, 'roleMenu.message'),
  [HEAD_TEXT_ID.description]: defaultDescription(style, t),
});

export const defaultDescription = (style: RoleMenuStyle, t: Translate) =>
  t(style === 'buttons' ? 'roleMenu.message.description' : 'roleMenu.message.descriptionReactions');

export const roleMenuContentOf = ({ message, style }: Pick<RoleMenu, 'message' | 'style'>) =>
  asSlotContent(message, ROLE_MENU_SLOTS[style], () => defaultRoleMenuContent(style));

/**
 * The content with its longest text shortened if the texts are longer together than there's room for. Saving it checks that, but roles and
 * emoji can be added in Discord after, and the roles have to fit.
 */
export function fittingContent(content: SlotContent, room: number): SlotContent {
  const texts = blocksOf(content).flatMap((block) => (block.type === 'text' && block.text !== null ? [{ id: block.id, text: block.text }] : []));
  const over = texts.reduce((sum, { text }) => sum + text.length, 0) - room;
  if (over <= 0 || texts.length === 0) return content;
  const longest = texts.reduce((a, b) => (b.text.length > a.text.length ? b : a));
  return withText(content, longest.id, shorten(longest.text, Math.max(longest.text.length - over, 1)));
}
