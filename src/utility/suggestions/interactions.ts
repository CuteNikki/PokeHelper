import {
  type ButtonInteraction,
  channelMention,
  CheckboxBuilder,
  type ChatInputCommandInteraction,
  type Guild,
  type GuildMember,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  type ModalSubmitInteraction,
  RadioGroupBuilder,
  RadioGroupOptionBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  ThreadAutoArchiveDuration,
  time,
  TimestampStyles,
} from 'discord.js';

import {
  countSuggestionVotes,
  createSuggestion,
  deleteSuggestion,
  getGuildSuggestions,
  getSuggestion,
  getSuggestionByMessage,
  getSuggestionTimesSince,
  getSuggestionVoters,
  type GuildSuggestions,
  type Suggestion,
  type SuggestionStatus,
  updateSuggestion,
  voteOnSuggestion,
} from 'database/suggestions';

import { formatPermissions } from 'utility/discord';
import { DiscordLimits } from 'utility/discordLimits';
import { formatDuration, HOUR } from 'utility/duration';
import { textIcon } from 'utility/emojis';
import { getTranslate, guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { createResponse, sendError, sendResponse } from 'utility/response';
import { missingBotPermissions } from 'utility/settings';
import { changeSuggestionStatus, suggestionQueue } from 'utility/suggestions/actions';
import {
  buildSuggestionMessage,
  buildVoterList,
  isVotingOpen,
  MAX_REASON_LENGTH,
  MAX_SUGGESTION_LENGTH,
  nextSuggestionAt,
  STATUS_ICONS,
  SUGGESTION_BUTTON_ID,
  SUGGESTION_STATUSES,
  parseVotersCustomId,
  suggestionChannelPermissions,
  suggestionThreadName,
} from 'utility/suggestions/message';

/** The popup a suggestion is written in. */
export const SUGGESTION_FORM_ID = 'suggestion:form';
/** The popup staff set a suggestion's status in, followed by the suggestion's ID. */
export const SUGGESTION_STATUS_PREFIX = 'suggestion:status:';
const TEXT_INPUT_ID = 'text';
const ANONYMOUS_INPUT_ID = 'anonymous';
const STATUS_INPUT_ID = 'status';
const REASON_INPUT_ID = 'reason';

/** One change to a suggestion at a time, so quick votes don't edit its post with counts that are already outdated. */

/** Whether someone may set a suggestion's status: whoever can manage the server, or has one of the staff roles. */
export const canManageSuggestions = (member: GuildMember, config: Pick<GuildSuggestions, 'staffRoleIds'> | null) =>
  member.permissions.has('ManageGuild') || Boolean(config?.staffRoleIds.some((roleId) => member.roles.cache.has(roleId)));

/** The suggestion channel, if it's set and the bot can post there. */
function suggestionChannel(guild: Guild, config: GuildSuggestions) {
  const channel = config.channelId ? guild.channels.cache.get(config.channelId) : null;
  return channel?.isSendable() && channel.isTextBased() && !channel.isThread() ? channel : null;
}

/** Why nothing can be suggested on a server right now, or null if it can. */
function unavailableReason(guild: Guild, config: GuildSuggestions | null, t: Translate): string | null {
  if (!config?.enabled || !config.channelId || !suggestionChannel(guild, config)) return t('suggestions.form.unavailable');
  const missing = missingBotPermissions(guild, config.channelId, suggestionChannelPermissions(config.threads));
  if (missing.length === 0) return null;
  return t('settings.channel.botPermissionsRefused', { channel: channelMention(config.channelId), permissions: formatPermissions(missing, t) });
}

/**
 * Why someone can't make another suggestion yet, as they reached the server's limit, or null if they can. Staff aren't limited.
 */
async function limitReason(member: GuildMember, config: GuildSuggestions, t: Translate): Promise<string | null> {
  if (config.limitCount === null || canManageSuggestions(member, config)) return null;
  const since = new Date(Date.now() - config.limitHours * HOUR);
  const next = nextSuggestionAt(await getSuggestionTimesSince(member.guild.id, member.id, since), { count: config.limitCount, hours: config.limitHours });
  if (!next) return null;
  return t('suggestions.form.limit', {
    count: config.limitCount,
    duration: formatDuration(config.limitHours * HOUR, t),
    next: time(next, TimestampStyles.RelativeTime),
  });
}

/** /suggest: the popup to write a suggestion in, with a box to leave the name off where the server allows it. */
export async function askForSuggestion(interaction: ChatInputCommandInteraction<'cached'>) {
  const t = getTranslate(interaction.locale);
  const config = await getGuildSuggestions(interaction.guildId);
  const problem = unavailableReason(interaction.guild, config, t) ?? (config && (await limitReason(interaction.member, config, t)));
  if (problem) return sendError(interaction, problem);

  const modal = new ModalBuilder()
    .setCustomId(SUGGESTION_FORM_ID)
    .setTitle(t('suggestions.form.title').slice(0, DiscordLimits.modalTitleLength))
    .addLabelComponents(
      new LabelBuilder()
        .setLabel(t('suggestions.form.text').slice(0, DiscordLimits.modalLabelLength))
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId(TEXT_INPUT_ID)
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(MAX_SUGGESTION_LENGTH)
            .setPlaceholder(t('suggestions.form.placeholder'))
            .setRequired(true),
        ),
    );
  if (config?.anonymous) {
    modal.addLabelComponents(
      new LabelBuilder()
        .setLabel(t('suggestions.form.anonymous').slice(0, DiscordLimits.modalLabelLength))
        .setDescription(t('suggestions.form.anonymousDescription'))
        .setCheckboxComponent(new CheckboxBuilder().setCustomId(ANONYMOUS_INPUT_ID)),
    );
  }
  return interaction.showModal(modal);
}

/** The popup with a suggestion was sent: post it, start its thread, and tell whoever wrote it where it is. */
export async function handleSuggestionForm(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

  const { guild } = interaction;
  // Checked again, as the settings can have changed while the popup was open
  const config = await getGuildSuggestions(guild.id);
  // Checked again too, as another suggestion can have been sent from a second popup meanwhile
  const problem = unavailableReason(guild, config, t) ?? (config && (await limitReason(interaction.member, config, t)));
  const channel = config && suggestionChannel(guild, config);
  if (problem || !config || !channel) return interaction.editReply(createResponse(problem ?? t('suggestions.form.unavailable'), 'error'));

  const text = interaction.fields.getTextInputValue(TEXT_INPUT_ID).trim();
  if (!text) return interaction.editReply(createResponse(t('suggestions.form.empty'), 'error'));
  const { fields } = interaction;
  // A box left from before anonymous suggestions were turned off doesn't count anymore
  const anonymous = config.anonymous && fields.fields.has(ANONYMOUS_INPUT_ID) && fields.getCheckbox(ANONYMOUS_INPUT_ID);

  const suggestion = await createSuggestion({ guildId: guild.id, authorId: interaction.user.id, anonymous, text, channelId: channel.id });
  const gt = guildTranslate(guild);
  const message = await channel.send(buildSuggestionMessage(suggestion, { up: 0, down: 0 }, gt)).catch((error: unknown) => {
    logger.error(error, `Failed to post suggestion #${suggestion.number} in guild ${guild.id}`);
    return null;
  });
  if (!message) {
    await deleteSuggestion(suggestion.id).catch(() => null);
    return interaction.editReply(createResponse(t('suggestions.form.failed'), 'error'));
  }

  let threadId: string | null = null;
  if (config.threads) {
    // A suggestion without its thread is still posted, so a thread that can't be started isn't an error
    const thread = await message
      .startThread({ name: suggestionThreadName(suggestion), autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek })
      .catch((error: unknown) => logger.warn(error, `Couldn't start a thread on suggestion #${suggestion.number} in guild ${guild.id}`));
    threadId = thread?.id ?? null;
    // An anonymous author isn't added, as the thread's members show who's in it
    if (thread && !anonymous) await thread.members.add(interaction.user.id).catch(() => null);
  }
  await updateSuggestion(suggestion.id, { messageId: message.id, threadId });

  const key = anonymous ? 'suggestions.form.postedAnonymously' : 'suggestions.form.posted';
  return interaction.editReply(createResponse(t(key, { number: suggestion.number, url: message.url }), 'success'));
}

/** A vote button: vote, switch the vote or take it back, and show the new counts on the post. */
async function vote(interaction: ButtonInteraction<'cached'>, up: boolean, t: Translate) {
  // The post is updated with the new counts, so the press only needs an answer
  await interaction.deferUpdate();
  const suggestion = await getSuggestionByMessage(interaction.message.id);
  if (!suggestion) return sendError(interaction, t('suggestions.post.gone'));
  if (!isVotingOpen(suggestion.status)) return sendError(interaction, t('suggestions.post.closed'));

  return suggestionQueue.run(suggestion.id, async () => {
    // Read again, as staff may have decided it or it may have been deleted while waiting in the queue
    const current = await getSuggestion(suggestion.id);
    if (!current) return sendError(interaction, t('suggestions.post.gone'));
    if (!isVotingOpen(current.status)) return sendError(interaction, t('suggestions.post.closed'));
    const { votes } = await voteOnSuggestion(current.id, interaction.user.id, up);
    await interaction.editReply(buildSuggestionMessage(current, votes, guildTranslate(interaction.guild)));
  });
}

/** The popup staff set a suggestion's status in, which shows who suggested it, also when it's anonymous. */
export function buildStatusModal(suggestion: Suggestion, authorName: string, t: Translate, customId = `${SUGGESTION_STATUS_PREFIX}${suggestion.id}`) {
  return new ModalBuilder()
    .setCustomId(customId)
    .setTitle(t('suggestions.manage.title', { number: suggestion.number }).slice(0, DiscordLimits.modalTitleLength))
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(t(suggestion.anonymous ? 'suggestions.manage.authorAnonymous' : 'suggestions.manage.author', { user: authorName })),
    )
    .addLabelComponents(
      new LabelBuilder().setLabel(t('suggestions.manage.status').slice(0, DiscordLimits.modalLabelLength)).setRadioGroupComponent(
        new RadioGroupBuilder().setCustomId(STATUS_INPUT_ID).addOptions(
          SUGGESTION_STATUSES.map((status) =>
            new RadioGroupOptionBuilder()
              .setValue(status)
              .setLabel(t(`suggestions.status.${status}`))
              .setDefault(status === suggestion.status),
          ),
        ),
      ),
      new LabelBuilder()
        .setLabel(t('suggestions.manage.reason').slice(0, DiscordLimits.modalLabelLength))
        .setDescription(t('suggestions.manage.reasonDescription'))
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId(REASON_INPUT_ID)
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(MAX_REASON_LENGTH)
            .setRequired(false)
            .setValue(suggestion.reason ?? ''),
        ),
    );
}

/** The Manage button: the popup to set the status, for staff only. */
async function askForStatus(interaction: ButtonInteraction<'cached'>, t: Translate) {
  // Both from the database, which is quick, as a popup has to be shown within 3 seconds
  const [suggestion, config] = await Promise.all([getSuggestionByMessage(interaction.message.id), getGuildSuggestions(interaction.guildId)]);
  if (!suggestion) return sendError(interaction, t('suggestions.post.gone'));
  if (!canManageSuggestions(interaction.member, config)) return sendError(interaction, t('suggestions.manage.staffOnly'));
  return interaction.showModal(buildStatusModal(suggestion, authorNameOf(interaction.guild, suggestion), t));
}

/** The Votes button, or a button of the list of who voted: one side of the votes, for staff only, starting with who voted for it. */
async function showVoters(interaction: ButtonInteraction<'cached'>, t: Translate) {
  const fromList = parseVotersCustomId(interaction.customId);
  // Answered first, as asking the database can take a moment. A button of the list replaces the list
  if (fromList) await interaction.deferUpdate();
  else await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

  const [suggestion, config] = await Promise.all([
    fromList ? getSuggestion(fromList.suggestionId) : getSuggestionByMessage(interaction.message.id),
    getGuildSuggestions(interaction.guildId),
  ]);
  if (!suggestion || suggestion.guildId !== interaction.guildId) return sendError(interaction, t('suggestions.post.gone'));
  // Checked on every press, as roles can change meanwhile
  if (!canManageSuggestions(interaction.member, config)) return sendError(interaction, t('suggestions.votes.staffOnly'));

  const side = fromList?.side ?? 'for';
  const [voters, votes] = await Promise.all([getSuggestionVoters(suggestion.id, side === 'for'), countSuggestionVotes(suggestion.id)]);
  const list = buildVoterList(suggestion, side, voters, votes, fromList?.page ?? 0, t);
  return fromList ? interaction.editReply(list) : sendResponse(interaction, list);
}

/** A button on a suggestion: a vote, or Votes and Manage for staff. */
export async function handleSuggestionButton(interaction: ButtonInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
  if (parseVotersCustomId(interaction.customId)) return showVoters(interaction, t);
  switch (interaction.customId) {
    case SUGGESTION_BUTTON_ID.up:
      return vote(interaction, true, t);
    case SUGGESTION_BUTTON_ID.down:
      return vote(interaction, false, t);
    case SUGGESTION_BUTTON_ID.manage:
      return askForStatus(interaction, t);
    case SUGGESTION_BUTTON_ID.votes:
      return showVoters(interaction, t);
    default:
      return sendError(interaction, t('system.outdated'));
  }
}

/** The status and reason given in a status popup, or null if the status isn't one there is. */
export function readStatusModal(interaction: ModalSubmitInteraction): { status: SuggestionStatus; reason: string | null } | null {
  const picked = interaction.fields.getRadioGroup(STATUS_INPUT_ID);
  if (!picked || !SUGGESTION_STATUSES.includes(picked as SuggestionStatus)) return null;
  return { status: picked as SuggestionStatus, reason: interaction.fields.getTextInputValue(REASON_INPUT_ID).trim() || null };
}

/** The name of a suggestion's author for the status popup, from what's known already, as asking Discord could take too long for a popup. */
export function authorNameOf(guild: Guild, suggestion: Suggestion) {
  const author = guild.members.cache.get(suggestion.authorId)?.user ?? guild.client.users.cache.get(suggestion.authorId);
  return author ? `${author.displayName} (@${author.username})` : suggestion.authorId;
}

/** The status popup was sent: save the status and reason, update the post, and tell the author if it changed. */
export async function handleStatusModal(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

  const id = interaction.customId.slice(SUGGESTION_STATUS_PREFIX.length);
  const [suggestion, config] = await Promise.all([getSuggestion(id), getGuildSuggestions(interaction.guildId)]);
  if (!suggestion || suggestion.guildId !== interaction.guildId) return interaction.editReply(createResponse(t('suggestions.post.gone'), 'error'));
  // Checked again, as roles can have changed while the popup was open
  if (!canManageSuggestions(interaction.member, config)) return interaction.editReply(createResponse(t('suggestions.manage.staffOnly'), 'error'));

  const answer = readStatusModal(interaction);
  if (!answer) return interaction.editReply(createResponse(t('system.outdated'), 'error'));
  const { status, reason } = answer;

  const updated = await changeSuggestionStatus(interaction.guild, suggestion.id, status, reason, interaction.user.id);
  if (!updated) return interaction.editReply(createResponse(t('suggestions.post.gone'), 'error'));

  const statusText = `${textIcon(STATUS_ICONS[status])} ${t(`suggestions.status.${status}`)}`;
  return interaction.editReply(createResponse(t('suggestions.manage.saved', { number: updated.number, status: statusText }), 'success'));
}
