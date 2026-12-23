import {
  ActionRowBuilder,
  bold,
  ButtonBuilder,
  type ButtonInteraction,
  ButtonStyle,
  type Client,
  ContainerBuilder,
  FileBuilder,
  type Guild,
  MessageFlags,
  type PermissionsString,
  RESTJSONErrorCodes,
  SeparatorBuilder,
  SeparatorSpacingSize,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';

import { getRunningEntriesOf } from 'database/giveaways';
import { ensureGuild } from 'database/guild';
import { getTempBans } from 'database/moderation';
import { deleteGuildData, deleteUserData, getGivenRoles, getGuildData, getUserData, type GivenRole } from 'database/privacy';

import { isHiddenOnWebsite, setHiddenOnWebsite } from 'database/user';

import { forgetAfk } from 'utility/afk';
import { dataFile } from 'utility/dataFile';
import { formatPermissions, isDiscordError } from 'utility/discord';
import { buttonIcon } from 'utility/emojis';
import { runCountingTask } from 'utility/counting/game';
import { buildConfirmation } from 'utility/confirm';
import { removeReactionOf } from 'utility/giveaways/reactions';
import { markPostChanged } from 'utility/giveaways/sync';
import { getTranslate, type Translate } from 'utility/i18next';
import { flushMessages } from 'utility/leveling/tracking';
import { logger } from 'utility/logger';
import { forgetLogConfig } from 'utility/logs/send';
import { caseNumber } from 'utility/moderation/run';
import { bannedAgain } from 'utility/moderation/tempBans';
import { createResponse, messageOf, type ResponsePayload, sendError } from 'utility/response';
import { settingsContext, type SettingsContext } from 'utility/settings';
import { MY_DATA_URL, PRIVACY_POLICY_URL } from 'utility/site';
import { removeTagCommands } from 'utility/tagCommands';
import { ThemeColors } from 'utility/theme';

/**
 * `/privacy`: download or delete what's stored about yourself, and about a server for those who manage it.
 * Its buttons are `privacy:<download|delete>:<user|guild>`, and `privacy:<hide|show>:user` for the website's leaderboards.
 */

export const PRIVACY_CUSTOM_ID_PREFIX = 'privacy:';
/** Who can download and delete a server's data: the same people who can change its settings. */
export const GUILD_DATA_PERMISSIONS: PermissionsString[] = ['ManageGuild'];

type Scope = 'user' | 'guild';
const privacyCustomId = (action: 'download' | 'delete' | 'hide' | 'show', scope: Scope) => `${PRIVACY_CUSTOM_ID_PREFIX}${action}:${scope}`;

/** The panel: your own data, and the server's below it when you can manage it. */
export async function buildPrivacyPanel(context: SettingsContext, t: Translate): Promise<ResponsePayload> {
  const isHidden = await isHiddenOnWebsite(context.userId);
  const buttons = (scope: Scope) =>
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(privacyCustomId('download', scope))
        .setLabel(t('privacy.download'))
        .setEmoji(buttonIcon('download'))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(privacyCustomId('delete', scope))
        .setLabel(t('privacy.delete'))
        .setEmoji(buttonIcon('trash-2'))
        .setStyle(ButtonStyle.Danger),
    );

  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${t('privacy.title')}\n${t('privacy.intro', { url: PRIVACY_POLICY_URL })}`))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${bold(t('privacy.user.title'))}\n${subtext(t('privacy.user.description'))}`))
    .addActionRowComponents(buttons('user'))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`${bold(t('privacy.website.title'))}\n${subtext(t(isHidden ? 'privacy.website.hidden' : 'privacy.website.shown'))}`),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(privacyCustomId(isHidden ? 'show' : 'hide', 'user'))
          .setLabel(t(isHidden ? 'privacy.website.show' : 'privacy.website.hide'))
          .setEmoji(buttonIcon('eye'))
          .setStyle(ButtonStyle.Secondary),
      ),
    );

  if (context.guild && context.member?.permissions.has(GUILD_DATA_PERMISSIONS)) {
    container
      .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`${bold(t('privacy.guild.title', { name: context.guild.name }))}\n${subtext(t('privacy.guild.description'))}`),
      )
      .addActionRowComponents(buttons('guild'));
  }

  return messageOf(container);
}

/** The buttons of the panel. Downloads come as a file only whoever pressed sees, deleting asks first. */
export async function handlePrivacyButton(interaction: ButtonInteraction): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  const [action, scope] = interaction.customId.slice(PRIVACY_CUSTOM_ID_PREFIX.length).split(':');
  if ((action === 'hide' || action === 'show') && scope === 'user') {
    await interaction.deferUpdate();
    await setHiddenOnWebsite(interaction.user.id, action === 'hide');
    return interaction.editReply(await buildPrivacyPanel(settingsContext(interaction), t));
  }
  if ((action !== 'download' && action !== 'delete') || (scope !== 'user' && scope !== 'guild')) return sendError(interaction, t('system.outdated'));

  // Checked when pressed, as permissions may have changed since the panel was opened
  if (scope === 'guild') {
    if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
    if (!interaction.memberPermissions.has(GUILD_DATA_PERMISSIONS)) {
      return sendError(interaction, t('system.button.permissions', { permissions: formatPermissions(GUILD_DATA_PERMISSIONS, t) }));
    }
  }

  if (action === 'delete') {
    await interaction.deferUpdate();
    return interaction.editReply(
      buildConfirmation(scope === 'user' ? 'privacy-delete-user' : 'privacy-delete-guild', {
        question: scope === 'user' ? t('privacy.user.confirm') : t('privacy.guild.confirm', { name: interaction.guild?.name ?? '' }),
        confirm: t('privacy.confirmButton'),
        cancel: t('privacy.cancelButton'),
      }),
    );
  }

  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const exportedAt = new Date().toISOString();
  const name = scope === 'user' ? `poke-helper-user-${interaction.user.id}.json` : `poke-helper-server-${interaction.guildId}.json`;
  const data = scope === 'user' ? await getUserData(interaction.user.id) : await getGuildData(interaction.guildId!);
  const made = dataFile({ exportedAt, ...data }, name);
  if (!made) return interaction.editReply(createResponse(t(`privacy.${scope}.tooBig`, { url: scope === 'user' ? MY_DATA_URL : PRIVACY_POLICY_URL }), 'error'));
  const lines = [t(`privacy.${scope}.downloaded`), ...(made.isCompressed ? [subtext(t('privacy.compressed'))] : [])];
  // A file on a message made of components only shows when a component points to it
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.success)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
    .addFileComponents(new FileBuilder().setURL(`attachment://${made.name}`));
  return interaction.editReply({ components: [container], files: [made.file], flags: [MessageFlags.IsComponentsV2] });
}

/** Take away roles the bot gave, as nothing would remember to take them away once their data is deleted. Failures are only logged. */
async function takeBackRoles(client: Client, roles: GivenRole[]) {
  for (const { guildId, userId, roleId } of roles) {
    const member = await client.guilds.cache
      .get(guildId)
      ?.members.fetch(userId)
      .catch(() => null);
    if (member?.roles.cache.has(roleId)) {
      await member.roles.remove(roleId).catch((error: unknown) => logger.warn(error, `Failed to take back role ${roleId} of ${userId} in guild ${guildId}`));
    }
  }
}

/** Delete everything about someone, in every server, from here or the website. */
export async function deleteEverythingAbout(client: Client, userId: string) {
  await takeBackRoles(client, await getGivenRoles({ userId }));
  const entries = await getRunningEntriesOf(userId);
  // Messages still waiting to be saved would come in after everything else is gone
  await flushMessages();
  await deleteUserData(userId);
  forgetAfk(userId);
  // Their entries are gone, so the posts of the giveaways they were in show one person fewer
  for (const entry of entries) markPostChanged(entry.giveaway.guildId, entry.giveawayId);
  // A reaction that stays on a giveaway's message would enter them again when the reactions are read before the draw
  for (const { giveaway } of entries) {
    const guild = client.guilds.cache.get(giveaway.guildId);
    if (guild) await removeReactionOf(guild, giveaway, userId);
  }
}

/** Delete everything about whoever confirmed, in every server. */
export async function deleteOwnData(context: SettingsContext, t: Translate): Promise<ResponsePayload> {
  await deleteEverythingAbout(context.client, context.userId);
  return createResponse(t('privacy.user.deleted'), 'warning');
}

/** Lift a server's temporary bans, as nothing would once their cases are deleted. Returns how many couldn't be lifted. */
async function liftTempBans(guild: Guild): Promise<number> {
  const t = getTranslate(guild.preferredLocale);
  let failed = 0;
  for (const modCase of await getTempBans(guild.id)) {
    if (await bannedAgain(guild, modCase)) continue;
    await guild.members.unban(modCase.userId, t('moderation.tempBanDataDeleted', { number: caseNumber(modCase, t) })).catch((error: unknown) => {
      // Lifted meanwhile
      if (isDiscordError(error, RESTJSONErrorCodes.UnknownBan)) return;
      failed++;
      logger.warn(error, `Failed to lift the temporary ban of ${modCase.userId} in guild ${guild.id}`);
    });
  }
  return failed;
}

/** Delete everything about the server, as if the bot was just added. */
export async function deleteServerData(context: SettingsContext, t: Translate): Promise<ResponsePayload> {
  const guildId = context.guild!.id;
  await takeBackRoles(context.client, await getGivenRoles({ guildId }));
  const notLifted = await liftTempBans(context.guild!);
  await removeTagCommands(context.guild!);
  // After a count that's being handled, so it doesn't save into what was just deleted
  await runCountingTask(guildId, () => deleteGuildData(guildId));
  forgetLogConfig(guildId);
  await ensureGuild(guildId);
  // Said, as those bans now last for good, which only the server's staff can undo
  const lines = [t('privacy.guild.deleted')];
  if (notLifted > 0) lines.push(subtext(t('privacy.guild.bansNotLifted', { count: notLifted })));
  return createResponse(lines.join('\n'), 'warning');
}
