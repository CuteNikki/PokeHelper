import { Events, type ModalSubmitInteraction } from 'discord.js';

import { Event } from 'classes/base/event';

import { handleSettingsModal } from 'settings/index';
import { ROUND_CONFIG_ID } from 'settings/levelingRounds';
import { ROLE_MENU_CUSTOM_ID } from 'settings/roleMenu';
import { TICKET_CONFIG_ID } from 'settings/tickets';
import { TAG_CONFIG_ID } from 'settings/tags';

import { blacklistProblem } from 'utility/blacklist';
import { COUNTING_PAGE_MODAL_PREFIX, handleCountingPageModal } from 'utility/counting/pages';
import { handleFeedbackForm, handleFeedbackReply } from 'utility/feedback/interactions';
import { FEEDBACK_ID } from 'utility/feedback/messages';
import { FRIEND_CODES_COPY_MODAL_ID } from 'utility/friendCodeView';
import { handleParticipantsModal, PARTICIPANTS_PREFIX } from 'utility/giveaways/participants';
import { getTranslate } from 'utility/i18next';
import { handleLeaderboardPageModal } from 'utility/leveling/leaderboardPageModal';
import { LEADERBOARD_PAGE_MODAL_PREFIX } from 'utility/leveling/leaderboardView';
import { handleNewRoundModal } from 'utility/leveling/roundSetup';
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
import { sendError, sendResponse } from 'utility/response';
import { countUsage } from 'utility/usage';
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
import { handleModmailCloseReason, handleModmailForm, handleWriteForm } from 'utility/modmail/interactions';
import { MODMAIL_ID } from 'utility/modmail/view';
import { handleCloseModal, TICKET_CLOSE_MODAL_ID } from 'utility/tickets/interactions';
import { handleTicketForm, TICKET_FORM_PREFIX } from 'utility/tickets/open';
import { handleNewTagModal } from 'utility/tagSetup';
import { handleNewTicketTypeModal } from 'utility/tickets/setup';

/** A popup's handler: what its custom ID starts with or is, and the name its usage is counted as, by feature and action like buttons. */
interface PopupRoute {
  name: string;
  matches: (customId: string) => boolean;
  handle: (interaction: ModalSubmitInteraction) => Promise<unknown>;
}

const startsWith = (prefix: string) => (customId: string) => customId.startsWith(prefix);
const is =
  (...ids: string[]) =>
  (customId: string) =>
    ids.includes(customId);
/** For popups that only work on a server the bot is on. */
const inServer =
  (handle: (interaction: ModalSubmitInteraction<'cached'>) => Promise<unknown>) =>
  async (interaction: ModalSubmitInteraction): Promise<unknown> =>
    interaction.inCachedGuild() ? handle(interaction) : undefined;

// In order, the first match wins
const ROUTES: PopupRoute[] = [
  { name: 'settings/edit', matches: startsWith(SETTINGS_CUSTOM_ID_PREFIX), handle: handleSettingsModal },
  { name: 'leveling/leaderboardPage', matches: startsWith(LEADERBOARD_PAGE_MODAL_PREFIX), handle: handleLeaderboardPageModal },
  { name: 'counting/page', matches: startsWith(COUNTING_PAGE_MODAL_PREFIX), handle: handleCountingPageModal },
  { name: 'pokemon/search', matches: startsWith(POKEDEX_SEARCH_MODAL_PREFIX), handle: handlePokedexSearchModal },
  { name: 'pokemon/guess', matches: startsWith(GUESS_MODAL_PREFIX), handle: handleGuessModal },
  { name: 'temporary-voice/edit', matches: startsWith(TEMP_VOICE_EDIT_MODAL_PREFIX), handle: handleTempVoiceModal },
  { name: 'sticky-messages/edit', matches: startsWith(STICKY_MODAL_PREFIX), handle: handleStickyModal },
  { name: 'moderation/casesPage', matches: startsWith(CASES_PREFIX), handle: handleCasesModal },
  { name: 'general/serverInfoPage', matches: startsWith(SERVER_INFO_PAGE_MODAL_PREFIX), handle: handleServerInfoModal },
  { name: 'tickets/newType', matches: startsWith(TICKET_CONFIG_ID.newType), handle: handleNewTicketTypeModal },
  { name: 'tags/new', matches: (customId) => customId === TAG_CONFIG_ID.new, handle: handleNewTagModal },
  { name: 'leveling/newRound', matches: is(ROUND_CONFIG_ID.new), handle: handleNewRoundModal },
  { name: 'tickets/open', matches: startsWith(TICKET_FORM_PREFIX), handle: handleTicketForm },
  { name: 'tickets/close', matches: is(TICKET_CLOSE_MODAL_ID), handle: handleCloseModal },
  { name: 'modmail/new', matches: startsWith(MODMAIL_ID.form), handle: handleModmailForm },
  { name: 'modmail/write', matches: startsWith(MODMAIL_ID.write), handle: inServer(handleWriteForm) },
  { name: 'modmail/close', matches: startsWith(MODMAIL_ID.closeReason), handle: inServer(handleModmailCloseReason) },
  { name: 'general/feedback', matches: is(FEEDBACK_ID.form), handle: handleFeedbackForm },
  { name: 'general/feedbackReply', matches: startsWith(FEEDBACK_ID.prefix), handle: handleFeedbackReply },
  { name: 'suggestions/new', matches: is(SUGGESTION_FORM_ID), handle: handleSuggestionForm },
  { name: 'role-menus/newOnMessage', matches: startsWith(ROLE_MENU_CUSTOM_ID.newOnMessage), handle: handleNewReactionMenuModal },
  { name: 'role-menus/move', matches: startsWith(ROLE_MENU_CUSTOM_ID.moveTo), handle: handleMoveReactionMenuModal },
  { name: 'suggestions/status', matches: startsWith(SUGGESTION_STATUS_PREFIX), handle: handleStatusModal },
  { name: 'suggestions/manage', matches: startsWith(SUGGESTION_MANAGE_PREFIX), handle: handleSuggestionManageModal },
  { name: 'giveaways/onMessage', matches: startsWith(REACTION_GIVEAWAY_MODAL_PREFIX), handle: handleReactionGiveawayModal },
  { name: 'custom-messages/edit', matches: startsWith(CUSTOM_MESSAGE_CONFIG_ID.modal), handle: handleCustomMessageModal },
  { name: 'giveaways/participantsPage', matches: startsWith(PARTICIPANTS_PREFIX), handle: inServer(handleParticipantsModal) },
  { name: 'moderation/panel', matches: startsWith(MOD_PANEL_PREFIX), handle: inServer(handleModerationPanelModal) },
  { name: 'general/copy', matches: is(COPY_IDS_MODAL_ID, FRIEND_CODES_COPY_MODAL_ID), handle: closeCopyModal },
];

/** Popups are handled by their custom ID, like buttons, so they work however long they were open, even across restarts. */
export default new Event({
  name: Events.InteractionCreate,
  once: false,
  async execute(_client, interaction) {
    if (!interaction.isModalSubmit()) return;
    const problem = blacklistProblem(interaction, getTranslate(interaction.locale));
    if (problem) return sendResponse(interaction, problem, { ephemeral: true });

    const route = ROUTES.find((entry) => entry.matches(interaction.customId));
    if (!route) return sendError(interaction, getTranslate(interaction.locale)('system.outdated'));
    countUsage({ guildId: interaction.guildId, kind: 'modal', name: route.name, userId: interaction.user.id });
    try {
      await route.handle(interaction);
    } catch (error) {
      logger.error(error, `Failed to handle the popup ${interaction.customId}`);
      await sendError(interaction, getTranslate(interaction.locale)('system.modal.error'));
    }
  },
});
