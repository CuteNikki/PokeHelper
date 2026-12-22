import { Button } from 'classes/base/button';

import { getRound } from 'database/levelingRounds';

import { getRoundSettings, renderRoundList, ROUND_CONFIG_ID } from 'settings/levelingRounds';

import { buildQuestion } from 'utility/confirm';
import { getTranslate } from 'utility/i18next';
import { removeRoundHere } from 'utility/leveling/manageRounds';
import { roundName } from 'utility/leveling/rounds';
import { askForNewRound } from 'utility/leveling/roundSetup';
import { createResponse, sendError, withNotice } from 'utility/response';
import { settingsContext } from 'utility/settings';

/** The buttons that act on one round, followed by its ID. */
const ROUND_ACTIONS = [ROUND_CONFIG_ID.delete, ROUND_CONFIG_ID.confirmDelete, ROUND_CONFIG_ID.back];

/** The buttons around the rounds. Everything they need, also to confirm deleting, is in their custom ID, so they never stop working. */
export default new Button({
  customId: 'roundcfg:',
  includesCustomId: true,
  permissions: ['ManageGuild'],
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);
    const { customId, guild } = interaction;

    // A popup has to be the first answer, so it's checked before anything is loaded
    if (customId === ROUND_CONFIG_ID.create) return askForNewRound(interaction);

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();
    if (customId === ROUND_CONFIG_ID.list) return interaction.editReply(await renderRoundList(guild, t));

    const action = ROUND_ACTIONS.find((prefix) => customId.startsWith(prefix));
    if (!action) return sendError(interaction, t('system.outdated'));
    const round = await getRound(customId.slice(action.length));
    if (round?.guildId !== guild.id) return interaction.editReply(createResponse(t('leveling.rounds.gone'), 'error'));

    const names = { round: roundName(round, t) };
    switch (action) {
      case ROUND_CONFIG_ID.delete:
        return interaction.editReply(
          buildQuestion(
            {
              question: t('leveling.rounds.settings.deleteQuestion', names),
              confirm: t('leveling.rounds.settings.deleteConfirm'),
              cancel: t('leveling.rounds.settings.keep'),
            },
            { confirm: `${ROUND_CONFIG_ID.confirmDelete}${round.id}`, cancel: `${ROUND_CONFIG_ID.back}${round.id}` },
          ),
        );
      case ROUND_CONFIG_ID.confirmDelete:
        await removeRoundHere(guild, round);
        return interaction.editReply(withNotice(t('leveling.rounds.settings.deleted', names), 'success', await renderRoundList(guild, t)));
      case ROUND_CONFIG_ID.back:
        return interaction.editReply(await getRoundSettings(round.id).render(settingsContext(interaction), t));
    }
  },
});
