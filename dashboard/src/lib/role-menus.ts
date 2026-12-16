import type { RoleMenuAnswer, RoleMenuSettings, RoleMenuStyle } from 'bot/api';
import type { Messages } from 'next-intl';

import {
  boxOf,
  dividerBlock,
  type EditorTexts,
  type Example,
  EXAMPLE_COLORS,
  type MessageContent,
  partsProblem,
  slotBlock,
  slotExamples,
  textBlock,
} from '@/lib/message';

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

/** Menus to start from: the bot's own, and ones made for what menus are often for, with the parts every menu has. */
export function roleMenuExamples(content: MessageContent, style: RoleMenuStyle, t: EditorTexts): Example[] {
  const example = (name: keyof Messages['editor']['roleMenuExample'], parts: MessageContent['parts']): Example => ({
    name: t(`roleMenuExample.${name}.name`),
    description: t(`roleMenuExample.${name}.about`),
    content: { parts },
  });
  const text = (key: keyof Messages['editor']['roleMenuExampleText']) => t(`roleMenuExampleText.${key}`);
  // Reactions need no buttons, and a menu has its buttons only with them
  const buttons = style === 'buttons' ? [slotBlock('roleButtons')] : [];
  return [
    ...slotExamples(content, style === 'buttons' ? 'roleButtons' : null, t),
    example('short', [textBlock('short-text', text('short')), slotBlock('roleList'), ...buttons]),
    example('pings', [
      boxOf('pings-box', EXAMPLE_COLORS.yellow, [textBlock('pings-title', text('pings')), dividerBlock('pings-divider'), slotBlock('roleList')]),
      ...buttons,
      textBlock('pings-footer', text('pingsFooter')),
    ]),
    example('games', [
      boxOf('games-box', EXAMPLE_COLORS.green, [
        textBlock('games-title', text('games')),
        slotBlock('roleList'),
        dividerBlock('games-divider', false),
        textBlock('games-footer', text('gamesFooter')),
        ...buttons,
      ]),
    ]),
    example('colors', [boxOf('colors-box', EXAMPLE_COLORS.pink, [textBlock('colors-title', text('colors')), slotBlock('roleList')]), ...buttons]),
  ];
}
