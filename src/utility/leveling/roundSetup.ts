import {
  type ButtonInteraction,
  LabelBuilder,
  ModalBuilder,
  type ModalSubmitInteraction,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';

import { ensureGuild } from 'database/guild';

import { getRoundSettings, parseRoundLength, ROUND_CONFIG_ID, tooLongText, unitLabel } from 'settings/levelingRounds';

import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { getTranslate } from 'utility/i18next';
import { addRoundHere } from 'utility/leveling/manageRounds';
import { asRoundName, isRoundLength, MAX_ROUND_NAME, MAX_ROUNDS, ROUND_UNITS } from 'utility/leveling/rounds';
import { sendError } from 'utility/response';
import { settingsContext } from 'utility/settings';

const FIELD = { name: 'name', every: 'every', unit: 'unit' } as const;

/** Ask for the name and length of a new round. */
export async function askForNewRound(interaction: ButtonInteraction<'cached'>) {
  const t = getTranslate(interaction.locale);
  const label = (text: string, description: string) => new LabelBuilder().setLabel(text.slice(0, DiscordLimits.modalLabelLength)).setDescription(description);
  return interaction.showModal(
    new ModalBuilder()
      .setCustomId(ROUND_CONFIG_ID.new)
      .setTitle(t('leveling.rounds.create.title').slice(0, DiscordLimits.modalTitleLength))
      .addLabelComponents(
        label(t('leveling.rounds.settings.every.label'), t('leveling.rounds.create.every')).setTextInputComponent(
          new TextInputBuilder().setCustomId(FIELD.every).setStyle(TextInputStyle.Short).setMaxLength(3).setPlaceholder('3').setRequired(true),
        ),
        label(t('leveling.rounds.settings.unit.label'), t('leveling.rounds.settings.unit.description')).setStringSelectMenuComponent(
          new StringSelectMenuBuilder()
            .setCustomId(FIELD.unit)
            .setRequired(true)
            .addOptions(
              ROUND_UNITS.map((unit, index) =>
                new StringSelectMenuOptionBuilder()
                  .setValue(unit)
                  .setLabel(unitLabel(unit, t))
                  .setDefault(index === 0),
              ),
            ),
        ),
        label(t('leveling.rounds.settings.name.label'), t('leveling.rounds.create.name')).setTextInputComponent(
          new TextInputBuilder().setCustomId(FIELD.name).setStyle(TextInputStyle.Short).setMaxLength(MAX_ROUND_NAME).setRequired(false),
        ),
      ),
  );
}

/** Make the round from the popup and show its settings in place of the list. */
export async function handleNewRoundModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild() || !interaction.isFromMessage()) return sendError(interaction, t('system.outdated'));
  if (!interaction.memberPermissions.has('ManageGuild')) {
    return sendError(interaction, t('system.modal.permissions', { permissions: t('permission.ManageGuild') }));
  }

  const { fields, guild } = interaction;
  const every = parseRoundLength(fields.getTextInputValue(FIELD.every));
  if (!every) return sendError(interaction, t('leveling.rounds.settings.every.invalid'));
  const unit = ROUND_UNITS.find((entry) => entry === fields.getStringSelectValues(FIELD.unit)[0]) ?? ROUND_UNITS[0];
  if (!isRoundLength({ every, unit })) return sendError(interaction, tooLongText(unit, t));

  await interaction.deferUpdate();
  await ensureGuild(guild.id);
  // Checked when it's made, as another admin may have added one while the popup was open
  const round = await addRoundHere(guild, { name: asRoundName(fields.getTextInputValue(FIELD.name)), every, unit });
  if (!round) return sendError(interaction, t('leveling.rounds.create.full', { max: formatNumber(MAX_ROUNDS, t) }));
  return interaction.editReply(await getRoundSettings(round.id).render(settingsContext(interaction), t));
}
