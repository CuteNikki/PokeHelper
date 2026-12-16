import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type Guild,
  type Message,
  type PermissionsString,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  subtext,
  TextDisplayBuilder,
} from 'discord.js';

import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import { deleteTicketPanel as deleteTicketPanelFromDatabase, getTicketPanel, getTicketPanels, updateTicketPanel, type TicketPanel } from 'database/tickets';

import { isMessageGone } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { buildCustomMessage } from 'utility/messages/build';
import { type Block, mapBlocks, replaceBoxes, type SlotBlock } from 'utility/messages/content';
import { KeyedQueue } from 'utility/queue';
import type { ResponsePayload } from 'utility/response';
import { ThemeColors } from 'utility/theme';
import { panelContentOf, panelDefaultTexts, TICKET_MESSAGE_ID } from 'utility/tickets/content';

/** The most ticket panels a server can have. */
export const MAX_TICKET_PANELS = 10;
/** The most types on a panel, two rows of buttons. */
export const MAX_PANEL_TYPES = 10;
/** What the bot needs in the channel a panel is posted in. */
export const TICKET_PANEL_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'SendMessages'];
/** Custom IDs of a panel's buttons, followed by the type's ID, and of its select, whose options are the types' IDs. */
export const TICKET_OPEN_ID = { button: 'ticket:open:', select: 'ticket:open' } as const;

/** Changes to a panel's message run one after another per panel, so two quick changes can't post it twice. */
const queue = new KeyedQueue();

/** The message members open tickets from. It's public, so pass the server's language. */
export function buildTicketPanelMessage(panel: TicketPanel, t: Translate): ResponsePayload {
  const texts = panelDefaultTexts(t);
  const content = mapBlocks(panelContentOf(panel), (block): (Block | SlotBlock)[] => [
    block.type === 'text' ? { ...block, text: block.text ?? texts[block.id] ?? '' } : block,
  ]);
  // Its texts can mention roles, which mustn't ping everyone who has them. The message is built that way
  return buildCustomMessage(
    `${TICKET_MESSAGE_ID.panel}${panel.id}`,
    replaceBoxes(content, (box) => ({ ...box, color: box.color ?? ThemeColors.info })),
    new Map(),
    false,
    { ticketTypes: typeComponents(panel, t) },
  );
}

/** What tickets are opened with: a select or a button per type, turned off with a note while the panel is. */
function typeComponents(panel: TicketPanel, t: Translate) {
  const note = panel.enabled ? [] : [new TextDisplayBuilder().setContent(subtext(t('tickets.panel.disabled')))];
  if (panel.types.length === 0) return note;

  if (panel.useSelect) {
    const select = new StringSelectMenuBuilder()
      .setCustomId(TICKET_OPEN_ID.select)
      .setPlaceholder(t('tickets.panel.placeholder'))
      .setDisabled(!panel.enabled)
      .addOptions(
        panel.types.map((type) => {
          const option = new StringSelectMenuOptionBuilder().setLabel(type.name.slice(0, DiscordLimits.optionLabelLength)).setValue(type.id);
          if (type.description) option.setDescription(type.description.slice(0, DiscordLimits.optionLabelLength));
          return type.emoji ? option.setEmoji(type.emoji) : option;
        }),
      );
    return [...note, new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)];
  }

  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let i = 0; i < panel.types.length; i += DiscordLimits.buttonsPerRow) {
    rows.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        panel.types.slice(i, i + DiscordLimits.buttonsPerRow).map((type) => {
          const button = new ButtonBuilder()
            .setCustomId(`${TICKET_OPEN_ID.button}${type.id}`)
            .setLabel(type.name.slice(0, DiscordLimits.buttonLabelLength))
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(!panel.enabled);
          return type.emoji ? button.setEmoji(type.emoji) : button;
        }),
      ),
    );
  }
  return [...note, ...rows];
}

/** The posted message of a panel, or null if it was deleted. Other problems, like Discord being down, are thrown, so a working panel isn't posted twice. */
async function fetchPanelMessage(guild: Guild, channelId: string, messageId: string): Promise<Message | null> {
  const channel = guild.channels.cache.get(channelId);
  if (!channel?.isTextBased()) return null;
  try {
    return await channel.messages.fetch(messageId);
  } catch (error) {
    if (isMessageGone(error)) return null;
    throw error;
  }
}

/** Delete the posted message of a panel, if there is one. Returns whether it's gone, which it isn't when Discord refused to delete it. */
async function deletePanelMessage(guild: Guild, channelId: string, messageId: string | null): Promise<boolean> {
  if (!messageId) return true;
  try {
    const message = await fetchPanelMessage(guild, channelId, messageId);
    await message?.delete();
    return true;
  } catch (error) {
    if (isMessageGone(error)) return true;
    logger.warn(error, `Failed to delete the ticket panel message ${messageId}`);
    return false;
  }
}

/**
 * Make a panel's posted message match its settings: edit, repost or take it down. Problems are logged rather than thrown, as the
 * settings are saved either way and the settings say when it isn't posted. `force` reposts it, moving it to the bottom of its channel.
 */
export async function syncTicketPanelMessage(guild: Guild, panelId: string, force = false) {
  return queue.run(panelId, () => syncNow(guild, panelId, force));
}

async function syncNow(guild: Guild, panelId: string, force: boolean) {
  try {
    const panel = await getTicketPanel(panelId);
    if (!panel || panel.guildId !== guild.id) return;

    if (panel.types.length === 0 || force) {
      // Kept until it's gone, so a message that's still there isn't posted a second time
      if (!(await deletePanelMessage(guild, panel.channelId, panel.messageId))) return;
      if (panel.messageId) await updateTicketPanel(panel.id, { messageId: null });
      if (panel.types.length === 0) return;
    }

    // Tickets turned off for the server show as turned off, like a single panel that is
    const { ticketsEnabled } = await getFeatureSwitches(guild.id);
    const payload = buildTicketPanelMessage({ ...panel, enabled: panel.enabled && ticketsEnabled }, guildTranslate(guild));
    const message = panel.messageId && !force ? await fetchPanelMessage(guild, panel.channelId, panel.messageId) : null;
    if (message) {
      await message.edit(payload);
      return;
    }

    const channel = guild.channels.cache.get(panel.channelId);
    if (!channel?.isTextBased()) return;
    const sent = await channel.send(payload);
    await updateTicketPanel(panel.id, { messageId: sent.id });
  } catch (error) {
    logger.error(error, `Failed to update the ticket panel ${panelId} in guild ${guild.id}`);
  }
}

/** Turn tickets on or off for the whole server. The posted panels show their buttons turned off, or on again. */
export async function setTicketsEnabled(guild: Guild, isEnabled: boolean) {
  await setFeatureSwitch(guild.id, 'ticketsEnabled', isEnabled);
  for (const panel of await getTicketPanels(guild.id)) await syncTicketPanelMessage(guild, panel.id);
}

/** Move a panel to another channel: its message there is posted by {@link syncTicketPanelMessage}, and the old one is deleted. */
export async function moveTicketPanel(guild: Guild, panelId: string, channelId: string) {
  return queue.run(panelId, async () => {
    const panel = await getTicketPanel(panelId);
    if (!panel || panel.guildId !== guild.id || panel.channelId === channelId) return;
    await deletePanelMessage(guild, panel.channelId, panel.messageId);
    await updateTicketPanel(panelId, { channelId, messageId: null });
  });
}

/** Delete a panel with its message and types. Open tickets stay open, and all tickets still count in the stats. */
export async function deleteTicketPanel(guild: Guild, panel: TicketPanel) {
  return queue.run(panel.id, async () => {
    // As it is now, as an update before it in the queue may have posted it again
    const current = (await getTicketPanel(panel.id)) ?? panel;
    await deletePanelMessage(guild, current.channelId, current.messageId);
    await deleteTicketPanelFromDatabase(panel.id);
  });
}
