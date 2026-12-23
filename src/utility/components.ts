import type { AnySelectMenuInteraction, ButtonInteraction, PermissionsString } from 'discord.js';
import { t } from 'i18next';

import { handlerName } from 'loading/components';

import { blacklistProblem } from 'utility/blacklist';
import { formatPermissions } from 'utility/discord';
import { getTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { takeBurst, takeCooldown, waitMessage } from 'utility/rateLimit';
import { sendError, sendResponse } from 'utility/response';
import { countUsage } from 'utility/usage';

/** What the button and select handlers have in common, which the checks before running one need. */
interface ComponentHandler<I> {
  options: {
    customId: string;
    isAuthorOnly?: boolean;
    permissions?: PermissionsString[];
    cooldown?: number;
    execute: (interaction: I) => unknown;
  };
}

/** The texts for buttons and for selects, which say which it was. */
const TEXTS = {
  button: { authorOnly: 'system.button.authorOnly', permissions: 'system.button.permissions', error: 'system.button.error' },
  selectMenu: { authorOnly: 'system.selectMenu.authorOnly', permissions: 'system.selectMenu.permissions', error: 'system.selectMenu.error' },
} as const;

/**
 * Run a button's or select's handler (undefined for unknown ones, like from an older version) after checking the blacklist, who may use it,
 * permissions and rate limits. Errors are logged and answered, so nobody is left with "This interaction failed".
 */
export async function handleComponent<I extends ButtonInteraction | AnySelectMenuInteraction>(
  interaction: I,
  handler: ComponentHandler<I> | undefined,
  kind: keyof typeof TEXTS,
): Promise<unknown> {
  const translate = getTranslate(interaction.locale);
  const texts = TEXTS[kind];
  const problem = blacklistProblem(interaction, translate);
  if (problem) return sendResponse(interaction, problem, { ephemeral: true });
  if (!handler) return sendError(interaction, translate('system.outdated'));
  const { options } = handler;

  if (options.isAuthorOnly) {
    const { message } = interaction;
    if (
      (message.interactionMetadata && message.interactionMetadata.user.id !== interaction.user.id) ||
      // The referenced message may have been deleted, in which case nobody counts as the author
      (message.reference && interaction.user.id !== (await message.fetchReference().catch(() => null))?.author.id)
    ) {
      return sendError(interaction, translate(texts.authorOnly));
    }
  }

  // Server-wide, as some of these change the whole server's settings, which a permission given in one channel mustn't allow. Only a
  // cached server's member has them, elsewhere they're a string, so there it's the ones Discord sent, which count the channel's too
  const memberPermissions = interaction.inCachedGuild() ? interaction.member.permissions : interaction.memberPermissions;
  if (options.permissions && memberPermissions && !memberPermissions.has(options.permissions)) {
    const permissions = formatPermissions(options.permissions, translate);
    return sendError(interaction, translate(texts.permissions, { permissions }));
  }

  if (options.cooldown) {
    const freeAt = takeCooldown(options.customId, interaction.user.id, options.cooldown);
    if (freeAt !== null) return sendError(interaction, waitMessage(freeAt, translate));
  }
  // Clicking a few times in a row is normal use, like paging or changing settings, so only spamming is stopped
  const freeAt = takeBurst(`${options.customId}:${interaction.user.id}`);
  if (freeAt !== null) return sendError(interaction, waitMessage(freeAt, translate));

  countUsage({ guildId: interaction.guildId, kind: kind === 'button' ? 'button' : 'select', name: handlerName(handler), userId: interaction.user.id });
  try {
    await options.execute(interaction);
  } catch (error) {
    logger.error(error, t(texts.error));
    await sendError(interaction, translate(texts.error));
  }
}
