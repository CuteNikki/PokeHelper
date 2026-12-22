import {
  CheckboxBuilder,
  FileUploadBuilder,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  type AnySelectMenuInteraction,
  type ButtonInteraction,
  type ModalSubmitInteraction,
} from 'discord.js';
import { getTranslate, type Translate } from 'utility/i18next';
import { buildTextModal } from 'utility/modal';

import { birthdaySettings } from 'settings/birthday';
import { countingSettings } from 'settings/counting';
import { CUSTOM_MESSAGE_PANEL_PREFIX, getCustomMessageSettings } from 'settings/customMessages';
import { levelingSettings } from 'settings/leveling';
import { getRoundSettings, ROUND_PANEL_PREFIX } from 'settings/levelingRounds';
import { logSettings } from 'settings/logs';
import { modmailSettings } from 'settings/modmail';
import { friendCodeSettings } from 'settings/friendCodes';
import { getGiveawaySettings, GIVEAWAY_PANEL_PREFIX } from 'settings/giveaway';
import { myBirthdaySettings } from 'settings/myBirthday';
import { getRoleMenuSettings, ROLE_MENU_PANEL_PREFIX } from 'settings/roleMenu';
import { starboardSettings } from 'settings/starboard';
import { suggestionSettings } from 'settings/suggestions';
import { ALERT_PANEL_PREFIX, getAlertSettings } from 'settings/socialAlerts';
import { getStatsSettings, STATS_PANEL_PREFIX } from 'settings/statsChannels';
import { getTagSettings, TAG_PANEL_PREFIX } from 'settings/tags';
import { getTempVoiceSettings, TEMP_VOICE_PANEL_PREFIX } from 'settings/tempVoice';
import { getTicketPanelSettings, getTicketTypeSettings, TICKET_PANEL_PREFIX, TICKET_TYPE_PREFIX } from 'settings/tickets';
import { botLookSettings } from 'settings/botLook';
import { welcomeSettings } from 'settings/welcome';

import { createResponse, sendError } from 'utility/response';
import { DiscordLimits } from 'utility/discordLimits';
import { parseSettingsCustomId, settingsContext, SettingsRefusal, type SettingsInput, type SettingsModal, type SettingsPanel } from 'utility/settings';

/** Every settings panel, so their buttons and selects can find them by ID. Role menus, join channels, giveaways, ticket panels, ticket types and custom messages have one per item. */
const panels: SettingsPanel[] = [
  countingSettings,
  levelingSettings,
  birthdaySettings,
  myBirthdaySettings,
  friendCodeSettings,
  logSettings,
  modmailSettings,
  starboardSettings,
  suggestionSettings,
  welcomeSettings,
  botLookSettings,
];

const MODAL_INPUT_ID = 'value';
/** The upload of a picture popup, and its box that takes the picture off. */
const MODAL_UPLOAD_ID = 'upload';
const MODAL_CLEAR_ID = 'clear';
/** The most characters typed into a popup, unless it says otherwise. */
const DEFAULT_INPUT_LENGTH = 20;

function getSettingsPanel(id: string) {
  if (id.startsWith(ROLE_MENU_PANEL_PREFIX)) return getRoleMenuSettings(id.slice(ROLE_MENU_PANEL_PREFIX.length));
  if (id.startsWith(TEMP_VOICE_PANEL_PREFIX)) return getTempVoiceSettings(id.slice(TEMP_VOICE_PANEL_PREFIX.length));
  if (id.startsWith(GIVEAWAY_PANEL_PREFIX)) return getGiveawaySettings(id.slice(GIVEAWAY_PANEL_PREFIX.length));
  if (id.startsWith(TICKET_PANEL_PREFIX)) return getTicketPanelSettings(id.slice(TICKET_PANEL_PREFIX.length));
  if (id.startsWith(TICKET_TYPE_PREFIX)) return getTicketTypeSettings(id.slice(TICKET_TYPE_PREFIX.length));
  if (id.startsWith(CUSTOM_MESSAGE_PANEL_PREFIX)) return getCustomMessageSettings(id.slice(CUSTOM_MESSAGE_PANEL_PREFIX.length));
  if (id.startsWith(ROUND_PANEL_PREFIX)) return getRoundSettings(id.slice(ROUND_PANEL_PREFIX.length));
  if (id.startsWith(TAG_PANEL_PREFIX)) return getTagSettings(id.slice(TAG_PANEL_PREFIX.length));
  if (id.startsWith(STATS_PANEL_PREFIX)) return getStatsSettings(id.slice(STATS_PANEL_PREFIX.length));
  if (id.startsWith(ALERT_PANEL_PREFIX)) return getAlertSettings(id.slice(ALERT_PANEL_PREFIX.length));
  return panels.find((panel) => panel.id === id);
}

type PanelInteraction = ButtonInteraction | AnySelectMenuInteraction | ModalSubmitInteraction;

/** Whether someone may change a panel's settings. Checked on every use, as permissions may have changed since it was opened. */
async function checkPermissions(interaction: PanelInteraction, panel: SettingsPanel, t: Translate) {
  if (panel.scope === 'user') return true;
  // Only a server the bot is in has settings, so a panel from anywhere else is outdated
  if (!interaction.inCachedGuild()) {
    await sendError(interaction, t('system.outdated'));
    return false;
  }
  if (interaction.memberPermissions.has(panel.permissions)) return true;
  // Said of what was used, as panels have selects and popups too
  const key = interaction.isButton() ? 'system.button.permissions' : interaction.isModalSubmit() ? 'system.modal.permissions' : 'system.selectMenu.permissions';
  await sendError(interaction, t(key, { permissions: panel.permissions.map((perm) => t(`permission.${perm}`)).join(', ') }));
  return false;
}

/** Save a change, run the panel's follow-up work, like updating a posted role menu, and show the updated panel. */
async function saveAndRender(interaction: PanelInteraction, panel: SettingsPanel, page: string, save: (() => Promise<unknown>) | undefined, t: Translate) {
  // Saving can wait behind other changes, like counting catching up, so defer to not run out of time to answer
  if (!interaction.deferred) await interaction.deferUpdate();
  const context = settingsContext(interaction);
  if (save) {
    try {
      await save();
      await panel.onSaved?.(context);
    } catch (error) {
      if (!(error instanceof SettingsRefusal)) throw error;
      // Shown again all the same, as some of it may have been saved, and it can be tried again from there
      await sendError(interaction, error.reason(t));
    }
  }
  await interaction.editReply(await panel.render(context, t, page));
}

/** Handle a button or select on a settings panel. */
export async function handleSettingsInteraction(interaction: ButtonInteraction | AnySelectMenuInteraction) {
  // Settings panels are only seen by the person using them, so they're in their language
  const t = getTranslate(interaction.locale);

  const id = parseSettingsCustomId(interaction.customId);
  const panel = id && getSettingsPanel(id.panelId);
  if (!id || !panel) return sendError(interaction, t('system.outdated'));
  if (!(await checkPermissions(interaction, panel, t))) return;

  // Answered before the settings are loaded, as Discord gives up after 3 seconds, unless it may open a popup, which has to be the first answer
  if (!panel.mayShowModal(id)) await interaction.deferUpdate();
  const input: SettingsInput = interaction.isAnySelectMenu() ? { type: 'select', values: interaction.values } : { type: 'button' };
  const result = await panel.handle(settingsContext(interaction), id, input, t);

  if (result.error) return sendError(interaction, result.error);
  // A popup has to be the first answer, so it's shown before anything is saved
  if (result.modal) return interaction.showModal(buildModal(result.modal));

  if (result.outdated) {
    if (!interaction.deferred) await interaction.deferUpdate();
    await interaction.editReply(await panel.render(settingsContext(interaction), t, result.page));
    await interaction.followUp({ ...createResponse(t('settings.outdated'), 'warning'), flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral] });
    return;
  }

  await saveAndRender(interaction, panel, result.page, result.save, t);
}

/** Handle a submitted settings popup. Its custom ID says what it's for, so it works however long it was open, even across restarts. */
export async function handleSettingsModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  // Settings popups are always opened from a panel
  if (!interaction.isFromMessage()) return sendError(interaction, t('system.outdated'));

  const id = parseSettingsCustomId(interaction.customId);
  const panel = id && getSettingsPanel(id.panelId);
  if (!id || !panel) return sendError(interaction, t('system.outdated'));
  if (!(await checkPermissions(interaction, panel, t))) return;

  // Answered before the settings are loaded, which can take a moment
  await interaction.deferUpdate();
  const { fields } = interaction;
  // Text popups have a text and picture popups an upload, but which one isn't in the custom ID
  const input = {
    text: fields.fields.has(MODAL_INPUT_ID) ? fields.getTextInputValue(MODAL_INPUT_ID) : '',
    files: fields.fields.has(MODAL_UPLOAD_ID) ? [...(fields.getUploadedFiles(MODAL_UPLOAD_ID)?.values() ?? [])] : [],
    clear: fields.fields.has(MODAL_CLEAR_ID) && fields.getCheckbox(MODAL_CLEAR_ID),
  };
  const result = await panel.submitModal(settingsContext(interaction), id, input, t);
  if (result.error) return sendError(interaction, result.error);
  await saveAndRender(interaction, panel, result.page, result.save, t);
}

function buildModal(modal: SettingsModal) {
  if (modal.upload) {
    return new ModalBuilder()
      .setCustomId(modal.customId)
      .setTitle(modal.title.slice(0, DiscordLimits.modalTitleLength))
      .addLabelComponents(
        new LabelBuilder()
          .setLabel(modal.label.slice(0, DiscordLimits.modalLabelLength))
          .setDescription(modal.upload.description)
          .setFileUploadComponent(
            new FileUploadBuilder().setCustomId(MODAL_UPLOAD_ID).setFileTypes('image').setMinValues(0).setMaxValues(1).setRequired(false),
          ),
        new LabelBuilder()
          .setLabel(modal.upload.clearLabel.slice(0, DiscordLimits.modalLabelLength))
          .setCheckboxComponent(new CheckboxBuilder().setCustomId(MODAL_CLEAR_ID).setDefault(false)),
      );
  }
  return buildTextModal({
    customId: modal.customId,
    title: modal.title,
    label: modal.label,
    inputId: MODAL_INPUT_ID,
    placeholder: modal.placeholder,
    value: modal.value,
    maxLength: modal.maxLength ?? DEFAULT_INPUT_LENGTH,
    optional: modal.optional,
    paragraph: modal.paragraph,
  });
}

/** The panels by the dashboard's page their settings are on, for names of settings in the server's history. One of several things has a panel each, which name their settings alike. */
const PANELS_BY_PAGE: Record<string, () => SettingsPanel> = {
  logs: () => logSettings,
  modmail: () => modmailSettings,
  leveling: () => levelingSettings,
  'leveling-rounds': () => getRoundSettings(''),
  starboard: () => starboardSettings,
  counting: () => countingSettings,
  suggestions: () => suggestionSettings,
  birthdays: () => birthdaySettings,
  welcome: () => welcomeSettings,
  'role-menus': () => getRoleMenuSettings(''),
  giveaways: () => getGiveawaySettings(''),
  tickets: () => getTicketPanelSettings(''),
  'ticket-types': () => getTicketTypeSettings(''),
  tags: () => getTagSettings(''),
  messages: () => getCustomMessageSettings(''),
  'temporary-voice': () => getTempVoiceSettings(''),
  'stats-channels': () => getStatsSettings(''),
  'social-alerts': () => getAlertSettings(''),
  'bot-look': () => botLookSettings,
};

/**
 * The name of a setting of a dashboard page, from the settings panel in Discord, which mostly calls them alike: the same, or without Id at
 * the end, like defaultChannel for defaultChannelId, or with the start before the last part left out, like channel for levelUpChannelId.
 */
export function settingLabel(page: string, key: string) {
  const panel = PANELS_BY_PAGE[page]?.();
  if (!panel) return null;
  const last = key.split('.').at(-1) ?? key;
  const short = last.replace(/Ids?$/, (ending) => (ending === 'Ids' ? 's' : ''));
  return panel.labelOf(last) ?? panel.labelOf(short) ?? null;
}
