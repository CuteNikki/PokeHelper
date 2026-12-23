import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  escapeMarkdown,
  type Guild,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  time,
  TimestampStyles,
  userMention,
} from 'discord.js';

import type { BlacklistEntry } from 'database/blacklist';

import type { Translate } from 'utility/i18next';
import { quietMessageOf } from 'utility/response';
import { APPEAL_URL, blacklistPageUrl } from 'utility/site';
import { quote } from 'utility/text';
import { ThemeColors } from 'utility/theme';

/** What's said to those on the blacklist, to the owners of servers on it, and to the bot's developers about appeals. */

/** Why someone or a server is on it, and until when, null for good. */
export type BlacklistDetails = Pick<BlacklistEntry, 'reason' | 'expiresAt'>;

const detailsOf = ({ reason, expiresAt }: BlacklistDetails, t: Translate) =>
  [
    expiresAt ? t('blacklist.ends', { time: time(expiresAt, TimestampStyles.LongDateShortTime) }) : t('blacklist.neverEnds'),
    ...(reason ? [t('blacklist.reason'), quote(reason)] : []),
  ].join('\n');

/** Parts below each other with a divider between them, and a button that opens a page of the website. */
function buildCard(color: number, parts: string[], button: { label: string; url: string }) {
  const container = new ContainerBuilder().setAccentColor(color);
  for (const [index, part] of parts.entries()) {
    if (index > 0) container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(part));
  }
  return quietMessageOf(
    container.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(button.label).setURL(button.url)),
    ),
  );
}

const appealButton = (t: Translate) => ({ label: t('blacklist.appealButton'), url: APPEAL_URL });

/** What someone on it gets in place of what they wanted to use. */
export const buildUserNotice = (details: BlacklistDetails, t: Translate) =>
  buildCard(ThemeColors.error, [t('blacklist.user'), detailsOf(details, t), t('blacklist.userHint')], appealButton(t));

/** What everyone on a server on it gets. Why is only for those who manage it, on the appeal page. */
export const buildServerNotice = (t: Translate) => buildCard(ThemeColors.error, [t('blacklist.server'), t('blacklist.serverHint')], appealButton(t));

/** The DM to a server's owner when the bot leaves it. */
export const buildLeftDm = (guild: Guild, details: BlacklistDetails, t: Translate) =>
  buildCard(
    ThemeColors.error,
    [t('blacklist.left', { server: escapeMarkdown(guild.name) }), detailsOf(details, t), t('blacklist.serverHint')],
    appealButton(t),
  );

/** The DM to the bot's developers about a new appeal, with what was written. */
export const buildAppealDm = ({ id, number, kind, targetId, name }: BlacklistEntry, authorId: string, text: string, t: Translate) =>
  buildCard(
    ThemeColors.info,
    [t(`blacklist.newAppeal.${kind}`, { number, user: userMention(authorId), server: escapeMarkdown(name ?? targetId) }), quote(escapeMarkdown(text))],
    { label: t('blacklist.newAppeal.button'), url: blacklistPageUrl(id) },
  );
