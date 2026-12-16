import type { RoleMenuAnswer, RoleMenuSettings, ServerChannel } from 'bot/api';

/** Where menus with buttons can be posted. */
export const MENU_CHANNELS: ServerChannel['kind'][] = ['text', 'announcement'];

/** What new roles start with, so each has a different one right away: colors first, as that's what many menus are for. */
const FIRST_EMOJI = ['🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '🟤', '⚫', '⚪', '🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '🟫', '⬛', '⬜', '⭐', '❤️'];

/** The first emoji that no role of the menu has. */
export const nextEmoji = (roles: RoleMenuSettings['roles']) => FIRST_EMOJI.find((emoji) => !roles.some((role) => role.emoji === emoji)) ?? FIRST_EMOJI[0];

/** Why the settings can't be saved yet, by its text in roleMenusPage.problems, or null if they can. The bot checks them again. */
export const roleMenuProblem = ({ description }: RoleMenuSettings, limits: RoleMenuAnswer['limits']) =>
  description !== null && description.length > limits.description ? 'description' : null;

/** The text of the posted menu, built like the bot does it. */
export function roleMenuText({ title, description, roles }: RoleMenuSettings, defaults: RoleMenuAnswer['defaults'], isOn: boolean) {
  return [
    `### ${title?.trim() || defaults.title}`,
    description?.trim() || defaults.description,
    '',
    ...roles.map(({ roleId, emoji }) => `${emoji} <@&${roleId}>`),
    ...(isOn ? [] : ['', `-# ${defaults.disabled}`]),
  ].join('\n');
}

/** A text of the bot as a field can show it, without emoji of the bot's own, which only Discord draws. */
export const withoutCustomEmoji = (text: string) => text.replaceAll(/<a?:\w+:\d+>\s*/g, '');
