import { Button } from 'classes/base/button';

import { getGuildLevelingConfiguration, getLeaderboardPosition } from 'database/leveling';
import { getRounds } from 'database/levelingRounds';

import { getTranslate } from 'utility/i18next';
import { boardOf, xpPeriodOf } from 'utility/leveling/boards';
import { buildLeaderboard, ITEMS_PER_PAGE } from 'utility/leveling/leaderboard';
import { buildLeaderboardPageModal } from 'utility/leveling/leaderboardPageModal';
import { LEADERBOARD_CUSTOM_ID_PREFIX, parseLeaderboardCustomId } from 'utility/leveling/leaderboardView';
import { pageOfPosition } from 'utility/pagination';
import { sendError } from 'utility/response';

/** The page buttons of the leaderboard. Each carries the view it leads to, so they work however old the message is. */
export default new Button({
  customId: LEADERBOARD_CUSTOM_ID_PREFIX,
  includesCustomId: true,
  isAuthorOnly: true,
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const t = getTranslate(interaction.locale);

    const parsed = parseLeaderboardCustomId(interaction.customId);
    if (!parsed) return sendError(interaction, t('system.outdated'));

    // The page button asks which page to go to in a popup, which has to be the first answer. Leveling being off is checked once it's sent
    if (parsed.action === 'goto') return interaction.showModal(buildLeaderboardPageModal(parsed.view, t));

    // Answered first, as Discord gives up after 3 seconds
    await interaction.deferUpdate();
    const levelingConfig = await getGuildLevelingConfiguration(interaction.guildId);
    if (!levelingConfig?.enabled) return sendError(interaction, t('leveling.disabled'));

    // Only whoever opened the leaderboard can use its buttons, so it's them
    let view = parsed.view;
    if (parsed.action === 'me') {
      const period = xpPeriodOf(boardOf(await getRounds(interaction.guildId), view.period));
      const position = await getLeaderboardPosition(interaction.guildId, interaction.user.id, period, view.sortOrder);
      if (position === null) return sendError(interaction, t('pagination.notListed'));
      view = { ...view, page: pageOfPosition(position, ITEMS_PER_PAGE) };
    }

    await interaction.editReply(await buildLeaderboard(view, interaction.guild, t));
  },
});
