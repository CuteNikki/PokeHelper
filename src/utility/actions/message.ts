import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  escapeMarkdown,
  MediaGalleryBuilder,
  StringSelectMenuBuilder,
  type RepliableInteraction,
  TextDisplayBuilder,
  type User,
  userMention,
} from 'discord.js';

import { countAction } from 'database/actions';

import { type Interaction, INTERACTIONS, isInteraction, type Reaction } from 'utility/actions/actions';
import { type ActionGif, getActionGif, hasActionGif } from 'utility/actions/gifs';
import { DiscordLimits } from 'utility/discordLimits';
import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { messageOf, quietMessageOf, type ResponsePayload, sendError, sendResponse } from 'utility/response';
import { ThemeColors } from 'utility/theme';

/** An action's text with its GIF under it, and the anime the GIF is from below that, or only the text without a GIF. */
export function actionContainer(text: string, gif: ActionGif | null, t: Translate): ContainerBuilder {
  const container = new ContainerBuilder().setAccentColor(ThemeColors.info).addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  if (!gif) return container;
  const anime = escapeMarkdown(gif.anime);
  return container
    .addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems((item) =>
        item.setURL(gif.url).setDescription(t('actions.gif', { anime: gif.anime }).slice(0, DiscordLimits.mediaDescriptionLength)),
      ),
    )
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('actions.credit', { anime })));
}

/** Someone's reaction, like blushing, naming them without pinging them. */
export const buildReaction = (user: User, action: Reaction, gif: ActionGif | null, t: Translate): ResponsePayload =>
  quietMessageOf(actionContainer(t(`actions.reactions.${action}`, { user: userMention(user.id) }), gif, t));

/** The start of the custom ID of the button to do an action back, followed by `action:user:target`. */
export const ACTION_BACK_PREFIX = 'action-back:';

export const actionBackId = (action: Interaction, userId: string, targetId: string) => `${ACTION_BACK_PREFIX}${action}:${userId}:${targetId}`;

/** The action, who did it and to whom, from the custom ID of its button to do it back, or null for one that isn't one. */
export function parseActionBackId(customId: string): { action: Interaction; userId: string; targetId: string } | null {
  const [action, userId, targetId] = customId.slice(ACTION_BACK_PREFIX.length).split(':');
  if (!customId.startsWith(ACTION_BACK_PREFIX) || !action || !isInteraction(action) || !userId || !targetId) return null;
  return { action, userId, targetId };
}

/**
 * Someone doing something with someone else, like hugging them, with how often they did, which pings only the one it's done to,
 * with a button for them to do it back.
 */
export function buildInteraction(user: User, target: User, action: Interaction, count: number, gif: ActionGif | null, t: Translate): ResponsePayload {
  const names = { user: userMention(user.id), target: userMention(target.id) };
  const text = `${t(`actions.interactions.${action}.text`, names)}\n-# ${t(`actions.interactions.${action}.count`, { ...names, count })}`;
  const back = new ButtonBuilder()
    .setCustomId(actionBackId(action, user.id, target.id))
    .setStyle(ButtonStyle.Secondary)
    .setEmoji(buttonIcon('arrow-left-right'))
    .setLabel(t(`actions.interactions.${action}.back`));
  const container = actionContainer(text, gif, t).addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(back));
  return { ...messageOf(container), allowedMentions: { users: [target.id] } };
}

/** The start of the custom ID of the select to pick an action to do with someone, followed by their ID. */
export const ACTION_PICK_PREFIX = 'action-pick:';

/** A select to pick what to do with someone, like hug or poke them, only shown to whoever opened it. */
export function buildInteractionPicker(target: User, t: Translate): ResponsePayload {
  const select = new StringSelectMenuBuilder()
    .setCustomId(`${ACTION_PICK_PREFIX}${target.id}`)
    .setPlaceholder(t('actions.pick.placeholder'))
    .addOptions((Object.keys(INTERACTIONS) as Interaction[]).map((action) => ({ label: t(`actions.interactions.${action}.label`), value: action })));
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('actions.pick.title', { target: userMention(target.id) })))
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select));
  return quietMessageOf(container);
}

/** Components as JSON with the one of a custom ID turned off, like a button that was used and can't be again. */
export function withComponentDisabled<T>(components: T[], customId: string): T[] {
  const disable = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(disable);
    if (node === null || typeof node !== 'object') return node;
    const copy = Object.fromEntries(Object.entries(node).map(([key, value]) => [key, disable(value)]));
    return copy.custom_id === customId ? { ...copy, disabled: true } : copy;
  };
  return components.map((component) => disable(component) as T);
}

/** Why someone can't do actions with someone else, like with themselves or a bot, or null when they can. */
export function interactionRefusal(user: User, target: User, t: Translate): string | null {
  if (target.id === user.id) return t('actions.self');
  if (target.bot) return t('actions.bot');
  return null;
}

/** Do something with someone, like hug them, and count it, unless it's yourself or a bot. */
export async function sendInteraction(interaction: RepliableInteraction, action: Interaction, target: User, t: Translate) {
  const refusal = interactionRefusal(interaction.user, target, t);
  if (refusal) return sendError(interaction, refusal);
  const count = await countAction(interaction.user.id, target.id, action);
  return sendWithGif(interaction, action, (gif) => buildInteraction(interaction.user, target, action, count, gif, t));
}

/** Answer with an action's GIF, waiting for nekos.best first if there's none left, which can take longer than Discord waits for an answer. */
export async function sendWithGif(interaction: RepliableInteraction, category: string, build: (gif: ActionGif | null) => ResponsePayload) {
  if (!hasActionGif(category) && !interaction.deferred && !interaction.replied) await interaction.deferReply();
  return sendResponse(interaction, build(await getActionGif(category)));
}
