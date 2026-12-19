import { type Guild, LabelBuilder, type Message, MessageFlags, ModalBuilder, type ModalSubmitInteraction, TextInputBuilder, TextInputStyle } from 'discord.js';

import { createDraft, MAX_DRAFTS, MAX_DURATION_MINUTES, MAX_PRIZE_LENGTH, MAX_WINNERS, MIN_DURATION_MINUTES, MIN_WINNERS } from 'database/giveaways';

import { getGiveawaySettings } from 'settings/giveaway';

import { DiscordLimits } from 'utility/discordLimits';
import { DURATION_INPUT_LENGTH, formatNumber } from 'utility/duration';
import { MAX_EMOJI_LENGTH, parseEmoji } from 'utility/emoji';
import { serverEmojis } from 'utility/emojis';
import { formatMinutes, parseMinutes, parseWhole } from 'utility/giveaways/input';
import { suggestedEmoji } from 'utility/giveaways/reactions';
import { getTranslate, type Translate } from 'utility/i18next';
import { createResponse, sendError, sendResponse } from 'utility/response';
import { settingsContext } from 'utility/settings';

/** The popup for a giveaway on a message that's already there: `gwmsg:<channel>:<message>`. */
export const REACTION_GIVEAWAY_MODAL_PREFIX = 'gwmsg:';

const INPUT = { prize: 'prize', duration: 'duration', winners: 'winners', emoji: 'emoji' } as const;
/** Long enough for the most winners there can be. */
const WINNERS_INPUT_LENGTH = String(MAX_WINNERS).length;

const field = (label: string, description: string, input: TextInputBuilder) =>
  new LabelBuilder().setLabel(label.slice(0, DiscordLimits.modalLabelLength)).setDescription(description).setTextInputComponent(input);

/** The popup asking what a giveaway on a message gives away, how long it runs, and the emoji to react with, which starts as the message's. */
export function buildReactionGiveawayModal(message: Message, t: Translate) {
  return new ModalBuilder()
    .setCustomId(`${REACTION_GIVEAWAY_MODAL_PREFIX}${message.channelId}:${message.id}`)
    .setTitle(t('giveaway.onMessage.title'))
    .addLabelComponents(
      field(
        t('giveaway.settings.prize.label'),
        t('giveaway.onMessage.prizeDescription'),
        new TextInputBuilder().setCustomId(INPUT.prize).setStyle(TextInputStyle.Short).setMaxLength(MAX_PRIZE_LENGTH),
      ),
      field(
        t('giveaway.settings.duration.label'),
        t('giveaway.onMessage.durationDescription'),
        new TextInputBuilder().setCustomId(INPUT.duration).setStyle(TextInputStyle.Short).setMaxLength(DURATION_INPUT_LENGTH).setPlaceholder('3d'),
      ),
      field(
        t('giveaway.settings.winners.label'),
        t('giveaway.onMessage.winnersDescription'),
        new TextInputBuilder()
          .setCustomId(INPUT.winners)
          .setStyle(TextInputStyle.Short)
          .setMaxLength(WINNERS_INPUT_LENGTH)
          .setValue(String(MIN_WINNERS))
          .setRequired(false),
      ),
      field(
        t('giveaway.settings.emoji.label'),
        t('giveaway.settings.emoji.description'),
        new TextInputBuilder().setCustomId(INPUT.emoji).setStyle(TextInputStyle.Short).setMaxLength(MAX_EMOJI_LENGTH).setValue(suggestedEmoji(message)),
      ),
    );
}

/** What's typed into the popup, checked, or why it can't be used. */
function readModal(
  interaction: ModalSubmitInteraction<'cached'>,
  guild: Guild,
  t: Translate,
): { error: string } | { prize: string; durationMinutes: number; winnerCount: number; reactionEmoji: string } {
  const durationMinutes = parseMinutes(interaction.fields.getTextInputValue(INPUT.duration), MIN_DURATION_MINUTES, MAX_DURATION_MINUTES);
  if (durationMinutes === null) return { error: t('giveaway.settings.duration.invalid', { max: formatMinutes(MAX_DURATION_MINUTES, t) }) };
  const winnersText = interaction.fields.getTextInputValue(INPUT.winners).trim();
  const winnerCount = winnersText ? parseWhole(winnersText, MIN_WINNERS, MAX_WINNERS) : MIN_WINNERS;
  if (winnerCount === null) return { error: t('giveaway.settings.winners.invalid', { max: formatNumber(MAX_WINNERS, t) }) };
  const reactionEmoji = parseEmoji(interaction.fields.getTextInputValue(INPUT.emoji), serverEmojis(guild));
  if (!reactionEmoji) return { error: t('giveaway.settings.emoji.invalid') };
  return { prize: interaction.fields.getTextInputValue(INPUT.prize).trim(), durationMinutes, winnerCount, reactionEmoji };
}

/** Make a draft on the message from the popup, and show its settings, where the rest is set before it's started. */
export async function handleReactionGiveawayModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
  if (!interaction.memberPermissions.has('ManageGuild')) {
    return sendError(interaction, t('system.modal.permissions', { permissions: t('permission.ManageGuild') }));
  }
  // Only whoever sets it up sees the draft
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

  const [channelId = '', messageId = ''] = interaction.customId.slice(REACTION_GIVEAWAY_MODAL_PREFIX.length).split(':');
  const input = readModal(interaction, interaction.guild, t);
  if ('error' in input) return interaction.editReply(createResponse(input.error, 'error'));

  // Starting it checks that the bot can still see the message and react to it, as that can change until then
  const draft = await createDraft({
    guildId: interaction.guildId,
    channelId,
    messageId,
    hostId: interaction.user.id,
    host: null,
    locale: interaction.guild.preferredLocale,
    ...input,
  }).catch((error: unknown) => {
    // Someone else made one on the same message meanwhile, as a message can only have one giveaway
    if ((error as { code?: string } | null)?.code === 'P2002') return 'taken' as const;
    throw error;
  });
  if (draft === 'taken') return interaction.editReply(createResponse(t('giveaway.onMessage.taken'), 'error'));
  if (!draft) return interaction.editReply(createResponse(t('giveaway.draft.tooMany', { max: formatNumber(MAX_DRAFTS, t) }), 'error'));
  return sendResponse(interaction, await getGiveawaySettings(draft.id).render(settingsContext(interaction), t), { ephemeral: true });
}
