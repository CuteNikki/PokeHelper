import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleSettingsModal } from 'settings/index';
import { ROLE_MENU_CUSTOM_ID } from 'settings/roleMenu';
import { TICKET_CONFIG_ID } from 'settings/tickets';

import { COUNTING_PAGE_MODAL_PREFIX, handleCountingPageModal } from 'utility/counting/pages';
import { FRIEND_CODES_COPY_MODAL_ID } from 'utility/friendCodeView';
import { handleParticipantsModal, PARTICIPANTS_PREFIX } from 'utility/giveaways/participants';
import { getTranslate } from 'utility/i18next';
import { handleLeaderboardPageModal } from 'utility/leveling/leaderboardPageModal';
import { LEADERBOARD_PAGE_MODAL_PREFIX } from 'utility/leveling/leaderboardView';
import { logger } from 'utility/logger';
import { CUSTOM_MESSAGE_CONFIG_ID } from 'utility/messages/editor';
import { handleCustomMessageModal } from 'utility/messages/modals';
import { COPY_IDS_MODAL_ID } from 'utility/logs/copyIds';
import { closeCopyModal } from 'utility/modal';
import { CASES_PREFIX, handleCasesModal } from 'utility/moderation/cases';
import { handleModerationPanelModal, MOD_PANEL_PREFIX } from 'utility/moderation/panel';
import { POKEDEX_SEARCH_MODAL_PREFIX } from 'utility/pokedex/entry';
import { GUESS_MODAL_PREFIX, handleGuessModal } from 'utility/pokedex/guess';
import { handlePokedexSearchModal } from 'utility/pokedex/pageRender';
import { sendError } from 'utility/response';
import { handleMoveReactionMenuModal, handleNewReactionMenuModal } from 'utility/roleMenuSetup';
import { SETTINGS_CUSTOM_ID_PREFIX } from 'utility/settings';
import { handleServerInfoModal, SERVER_INFO_PAGE_MODAL_PREFIX } from 'utility/serverInfo';
import { STICKY_MODAL_PREFIX } from 'utility/sticky';
import { handleStatusModal, handleSuggestionForm, SUGGESTION_FORM_ID, SUGGESTION_STATUS_PREFIX } from 'utility/suggestions/interactions';
import { handleSuggestionManageModal, SUGGESTION_MANAGE_PREFIX } from 'utility/suggestions/manage';
import { handleReactionGiveawayModal, REACTION_GIVEAWAY_MODAL_PREFIX } from 'utility/giveaways/startOnMessage';
import { handleStickyModal } from 'utility/stickyModal';
import { handleTempVoiceModal } from 'utility/tempVoice/controls';
import { TEMP_VOICE_EDIT_MODAL_PREFIX } from 'utility/tempVoice/panel';
import { handleCloseModal, TICKET_CLOSE_MODAL_ID } from 'utility/tickets/interactions';
import { handleTicketForm, TICKET_FORM_PREFIX } from 'utility/tickets/open';
import { handleNewTicketTypeModal } from 'utility/tickets/setup';

/** Popups are handled by their custom ID, like buttons, so they work however long they were open, even across restarts. */
export default new Event({
  name: Events.InteractionCreate,
  once: false,
  async execute(_client, interaction) {
    if (!interaction.isModalSubmit()) return;

    try {
      if (interaction.customId.startsWith(SETTINGS_CUSTOM_ID_PREFIX)) await handleSettingsModal(interaction);
      else if (interaction.customId.startsWith(LEADERBOARD_PAGE_MODAL_PREFIX)) await handleLeaderboardPageModal(interaction);
      else if (interaction.customId.startsWith(COUNTING_PAGE_MODAL_PREFIX)) await handleCountingPageModal(interaction);
      else if (interaction.customId.startsWith(POKEDEX_SEARCH_MODAL_PREFIX)) await handlePokedexSearchModal(interaction);
      else if (interaction.customId.startsWith(GUESS_MODAL_PREFIX)) await handleGuessModal(interaction);
      else if (interaction.customId.startsWith(TEMP_VOICE_EDIT_MODAL_PREFIX)) await handleTempVoiceModal(interaction);
      else if (interaction.customId.startsWith(STICKY_MODAL_PREFIX)) await handleStickyModal(interaction);
      else if (interaction.customId.startsWith(CASES_PREFIX)) await handleCasesModal(interaction);
      else if (interaction.customId.startsWith(SERVER_INFO_PAGE_MODAL_PREFIX)) await handleServerInfoModal(interaction);
      else if (interaction.customId.startsWith(TICKET_CONFIG_ID.newType)) await handleNewTicketTypeModal(interaction);
      else if (interaction.customId.startsWith(TICKET_FORM_PREFIX)) await handleTicketForm(interaction);
      else if (interaction.customId === TICKET_CLOSE_MODAL_ID) await handleCloseModal(interaction);
      else if (interaction.customId === SUGGESTION_FORM_ID) await handleSuggestionForm(interaction);
      else if (interaction.customId.startsWith(ROLE_MENU_CUSTOM_ID.newOnMessage)) await handleNewReactionMenuModal(interaction);
      else if (interaction.customId.startsWith(ROLE_MENU_CUSTOM_ID.moveTo)) await handleMoveReactionMenuModal(interaction);
      else if (interaction.customId.startsWith(SUGGESTION_STATUS_PREFIX)) await handleStatusModal(interaction);
      else if (interaction.customId.startsWith(SUGGESTION_MANAGE_PREFIX)) await handleSuggestionManageModal(interaction);
      else if (interaction.customId.startsWith(REACTION_GIVEAWAY_MODAL_PREFIX)) await handleReactionGiveawayModal(interaction);
      else if (interaction.customId.startsWith(CUSTOM_MESSAGE_CONFIG_ID.modal)) await handleCustomMessageModal(interaction);
      else if (interaction.customId.startsWith(PARTICIPANTS_PREFIX)) {
        if (interaction.inCachedGuild()) await handleParticipantsModal(interaction);
      } else if (interaction.customId.startsWith(MOD_PANEL_PREFIX)) {
        if (interaction.inCachedGuild()) await handleModerationPanelModal(interaction);
      } else if (interaction.customId === COPY_IDS_MODAL_ID || interaction.customId === FRIEND_CODES_COPY_MODAL_ID) await closeCopyModal(interaction);
      else await sendError(interaction, getTranslate(interaction.locale)('system.outdated'));
    } catch (error) {
      logger.error(error, `Failed to handle the popup ${interaction.customId}`);
      await sendError(interaction, getTranslate(interaction.locale)('system.modal.error'));
    }
  },
});
