import { ContainerBuilder, escapeMarkdown, MediaGalleryBuilder, type RepliableInteraction, TextDisplayBuilder, type User, userMention } from 'discord.js';

import type { Reaction } from 'utility/actions/actions';
import { type ActionGif, getActionGif, hasActionGif } from 'utility/actions/gifs';
import { DiscordLimits } from 'utility/discordLimits';
import type { Translate } from 'utility/i18next';
import { quietMessageOf, type ResponsePayload, sendResponse } from 'utility/response';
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

/** Answer with an action's GIF, waiting for nekos.best first if there's none left, which can take longer than Discord waits for an answer. */
export async function sendWithGif(interaction: RepliableInteraction, category: string, build: (gif: ActionGif | null) => ResponsePayload) {
  if (!hasActionGif(category) && !interaction.deferred && !interaction.replied) await interaction.deferReply();
  return sendResponse(interaction, build(await getActionGif(category)));
}
