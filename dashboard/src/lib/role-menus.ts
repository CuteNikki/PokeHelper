import type { RoleMenuAnswer, RoleMenuSettings } from 'bot/api';

import { partsProblem } from '@/lib/message';

/** What new roles start with, so each has a different one right away: colors first, as that's what many menus are for. */
const FIRST_EMOJI = ['🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '🟤', '⚫', '⚪', '🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '🟫', '⬛', '⬜', '⭐', '❤️'];

/** The first emoji that no role of the menu has. */
export const nextEmoji = (roles: RoleMenuSettings['roles']) => FIRST_EMOJI.find((emoji) => !roles.some((role) => role.emoji === emoji)) ?? FIRST_EMOJI[0];

/** How long the texts of a menu can be together, so the list of its roles still fits. */
export const roleMenuTextLength = ({ roles }: RoleMenuSettings, { text, role }: RoleMenuAnswer['limits']) =>
  roles.reduce((room, { emoji }) => room - emoji.length - role, text);

/** Why a menu can't be saved yet, or null if it can. The bot checks it again. A message that isn't the bot's isn't changed. */
export function roleMenuProblem(settings: RoleMenuSettings, { ownMessage, limits }: Pick<RoleMenuAnswer, 'ownMessage' | 'limits'>) {
  if (!ownMessage) return null;
  const maxText = roleMenuTextLength(settings, limits);
  const part = partsProblem(settings.message, false, maxText);
  return part && { part, maxText };
}
