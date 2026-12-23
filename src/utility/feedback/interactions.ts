import {
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  type ModalSubmitInteraction,
  RadioGroupBuilder,
  RadioGroupOptionBuilder,
  TextInputBuilder,
  TextInputStyle,
  time,
  TimestampStyles,
} from 'discord.js';

import { FEEDBACK_KINDS, type FeedbackKind, getFeedback } from 'database/feedback';

import { isDeveloper } from 'utility/developers';
import { DiscordLimits } from 'utility/discordLimits';
import {
  answerAsDeveloper,
  MAX_FEEDBACK_PER_DAY,
  MAX_FEEDBACK_TEXT,
  MAX_FEEDBACK_TITLE,
  nextFeedbackAt,
  replyToFeedback,
  sendFeedback,
} from 'utility/feedback/actions';
import { buildFeedbackSent, FEEDBACK_ID } from 'utility/feedback/messages';
import { getTranslate, type Translate } from 'utility/i18next';
import { waitMessage } from 'utility/rateLimit';
import { createResponse, sendError } from 'utility/response';

const KIND_INPUT_ID = 'kind';
const TITLE_INPUT_ID = 'title';
const TEXT_INPUT_ID = 'text';

const limitText = (nextAt: Date, t: Translate) => t('feedback.limit', { count: MAX_FEEDBACK_PER_DAY, next: time(nextAt, TimestampStyles.RelativeTime) });

const label = (text: string) => new LabelBuilder().setLabel(text.slice(0, DiscordLimits.modalLabelLength));

/** /feedback: the popup to write a bug report or feature request in. */
export async function askForFeedback(interaction: ChatInputCommandInteraction) {
  const t = getTranslate(interaction.locale);
  // Said before they write it, as the text would be lost
  const nextAt = await nextFeedbackAt(interaction.user.id);
  if (nextAt) return sendError(interaction, limitText(nextAt, t));

  return interaction.showModal(
    new ModalBuilder()
      .setCustomId(FEEDBACK_ID.form)
      .setTitle(t('feedback.form.title').slice(0, DiscordLimits.modalTitleLength))
      .addLabelComponents(
        label(t('feedback.form.kind'))
          .setDescription(t('feedback.form.kindDescription'))
          .setRadioGroupComponent(
            new RadioGroupBuilder()
              .setCustomId(KIND_INPUT_ID)
              .setRequired(true)
              .addOptions(
                FEEDBACK_KINDS.map((kind) =>
                  new RadioGroupOptionBuilder()
                    .setValue(kind)
                    .setLabel(t(`feedback.form.kinds.${kind}.label`))
                    .setDescription(t(`feedback.form.kinds.${kind}.description`)),
                ),
              ),
          ),
        label(t('feedback.form.short')).setTextInputComponent(
          new TextInputBuilder()
            .setCustomId(TITLE_INPUT_ID)
            .setStyle(TextInputStyle.Short)
            .setMaxLength(MAX_FEEDBACK_TITLE)
            .setPlaceholder(t('feedback.form.shortPlaceholder'))
            .setRequired(true),
        ),
        label(t('feedback.form.text')).setTextInputComponent(
          new TextInputBuilder()
            .setCustomId(TEXT_INPUT_ID)
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(MAX_FEEDBACK_TEXT)
            .setPlaceholder(t('feedback.form.textPlaceholder'))
            .setRequired(true),
        ),
      ),
  );
}

/** The popup with a new report was sent. */
export async function handleFeedbackForm(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const kind = interaction.fields.getRadioGroup(KIND_INPUT_ID) as FeedbackKind | null;
  const title = interaction.fields.getTextInputValue(TITLE_INPUT_ID).trim();
  const text = interaction.fields.getTextInputValue(TEXT_INPUT_ID).trim();
  // Discord wants something in each, but takes spaces
  if (!kind || !FEEDBACK_KINDS.includes(kind) || !title || !text) return interaction.editReply(createResponse(t('feedback.empty'), 'error'));

  const sent = await sendFeedback(interaction.client, {
    kind,
    title,
    text,
    authorId: interaction.user.id,
    locale: interaction.locale,
    // As an app on their account it can be used on servers the bot isn't on, whose name nobody could look up
    guildId: interaction.inCachedGuild() ? interaction.guildId : null,
    website: false,
  });
  return interaction.editReply('nextAt' in sent ? createResponse(limitText(sent.nextAt, t), 'error') : buildFeedbackSent(sent.feedback, t));
}

/** Whether a button or popup is about writing as a developer or as whoever sent the report, and which report. */
function parseWriteId(customId: string) {
  const asDeveloper = customId.startsWith(FEEDBACK_ID.answer);
  return { asDeveloper, id: customId.slice((asDeveloper ? FEEDBACK_ID.answer : FEEDBACK_ID.reply).length) };
}

/** Answer on a DM: the popup to write in. */
export async function askForFeedbackReply(interaction: ButtonInteraction) {
  const t = getTranslate(interaction.locale);
  const feedback = await getFeedback(parseWriteId(interaction.customId).id);
  if (!feedback) return sendError(interaction, t('feedback.gone'));
  return interaction.showModal(
    new ModalBuilder()
      .setCustomId(interaction.customId)
      .setTitle(t(`feedback.reply.title.${feedback.kind}`, { number: feedback.number }).slice(0, DiscordLimits.modalTitleLength))
      .addLabelComponents(
        label(t('feedback.reply.text')).setTextInputComponent(
          new TextInputBuilder().setCustomId(TEXT_INPUT_ID).setStyle(TextInputStyle.Paragraph).setMaxLength(MAX_FEEDBACK_TEXT).setRequired(true),
        ),
      ),
  );
}

/** The popup to answer was sent, by a developer or whoever wrote the report. */
export async function handleFeedbackReply(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const { client, user } = interaction;
  const { asDeveloper, id } = parseWriteId(interaction.customId);
  const text = interaction.fields.getTextInputValue(TEXT_INPUT_ID).trim();
  if (!text) return interaction.editReply(createResponse(t('feedback.empty'), 'error'));

  if (asDeveloper) {
    // Checked again here, as someone can have been a developer when they got the DM
    const feedback = (await isDeveloper(client, user.id)) ? await getFeedback(id) : null;
    const answered = feedback && (await answerAsDeveloper(client, id, user.id, text, feedback.status));
    if (!answered) return interaction.editReply(createResponse(t('feedback.gone'), 'error'));
    return interaction.editReply(createResponse(t(answered.isDelivered ? 'feedback.reply.sent' : 'feedback.reply.undelivered'), 'success'));
  }

  const replied = await replyToFeedback(client, id, user.id, text);
  if ('nextAt' in replied) return interaction.editReply(createResponse(waitMessage(replied.nextAt, t), 'error'));
  return interaction.editReply('gone' in replied ? createResponse(t('feedback.gone'), 'error') : createResponse(t('feedback.reply.sent'), 'success'));
}
