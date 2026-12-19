import {
  ActionRowBuilder,
  type AnySelectMenuInteraction,
  ButtonBuilder,
  type ButtonInteraction,
  ButtonStyle,
  channelMention,
  ContainerBuilder,
  type Guild,
  hyperlink,
  messageLink,
  type ModalSubmitInteraction,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  time,
  TimestampStyles,
  userMention,
} from 'discord.js';

import {
  countSuggestionsByStatus,
  countSuggestionVotes,
  countVotesOf,
  getGuildSuggestion,
  listSuggestions,
  type Suggestion,
  type SuggestionStatus,
} from 'database/suggestions';

import { buildQuestion } from 'utility/confirm';
import { formatNumber } from 'utility/duration';
import { buttonIcon, textIcon } from 'utility/emojis';
import { getTranslate, type Translate } from 'utility/i18next';
import { buildPageRow, clampPage } from 'utility/pagination';
import { quietMessageOf, type ResponsePayload, sendError, withNotice } from 'utility/response';
import { changeSuggestionStatus, removeSuggestions, removeSuggestionsWithStatus } from 'utility/suggestions/actions';
import { authorNameOf, buildStatusModal, readStatusModal } from 'utility/suggestions/interactions';
import { STATUS_ICONS, SUGGESTION_STATUSES } from 'utility/suggestions/message';
import { shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';

/**
 * Custom IDs of the suggestion list of /suggestion-config list and the panel of a suggestion, after this:
 * - `list:<filter>:<page>`, and the select `filter`, which picks the status to list
 * - `bulk:<status>`, and `bulkYes:<status>` or `bulkKeep:<status>` to delete them with or without their posts
 * - an action and `:<suggestion>`, like `view:<suggestion>`, and the popup `statusSet:<suggestion>`
 */
export const SUGGESTION_MANAGE_PREFIX = 'sgm:';

type Filter = SuggestionStatus | 'all';
const FILTERS: Filter[] = ['all', ...SUGGESTION_STATUSES];
const isFilter = (value: string | undefined): value is Filter => FILTERS.includes(value as Filter);
const isStatus = (value: string | undefined): value is SuggestionStatus => SUGGESTION_STATUSES.includes(value as SuggestionStatus);

type Action = 'view' | 'status' | 'delete' | 'deleteYes' | 'deleteKeep';
const ACTIONS: Action[] = ['view', 'status', 'delete', 'deleteYes', 'deleteKeep'];
const manageId = (action: Action, suggestionId: string) => `${SUGGESTION_MANAGE_PREFIX}${action}:${suggestionId}`;
const statusModalId = (suggestionId: string) => `${SUGGESTION_MANAGE_PREFIX}statusSet:${suggestionId}`;

/** The list's buttons for a filter and page. The current page ends in what it is, as previous can lead to the same page. */
const listId = (filter: Filter, page: number, suffix?: string) => `${SUGGESTION_MANAGE_PREFIX}list:${filter}:${page}${suffix ? `:${suffix}` : ''}`;

/** Like the giveaway list: each takes three components and one for the space above it, and five fit with the rest and a notice. */
const LIST_PAGE_SIZE = 5;
/** How much of a suggestion's text the list shows, on one line. */
const LIST_TEXT_LENGTH = 80;

const statusText = (status: SuggestionStatus, t: Translate) => `${textIcon(STATUS_ICONS[status])} ${t(`suggestions.status.${status}`)}`;

/** A server's suggestions, newest first, all or the ones with a status, a page at a time, each with a button to manage it. */
export async function renderSuggestionList(guild: Guild, filter: Filter, t: Translate, requestedPage = 0): Promise<ResponsePayload> {
  const counts = await countSuggestionsByStatus(guild.id);
  const countOf = (option: Filter) => (option === 'all' ? Object.values(counts).reduce((sum, count) => sum + count, 0) : counts[option]);
  const total = countOf(filter);
  const { page, pages } = clampPage(requestedPage, total, LIST_PAGE_SIZE);
  const { suggestions } = await listSuggestions(guild.id, filter === 'all' ? null : filter, page * LIST_PAGE_SIZE, LIST_PAGE_SIZE);
  const votes = await countVotesOf(suggestions.map((suggestion) => suggestion.id));

  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('suggestions.list.title')))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder().setCustomId(`${SUGGESTION_MANAGE_PREFIX}filter`).addOptions(
          FILTERS.map((option) =>
            new StringSelectMenuOptionBuilder()
              .setValue(option)
              .setLabel(
                t('suggestions.list.filter', {
                  status: option === 'all' ? t('suggestions.list.all') : t(`suggestions.status.${option}`),
                  count: formatNumber(countOf(option), t),
                }),
              )
              .setDefault(option === filter),
          ),
        ),
      ),
    );

  if (suggestions.length === 0) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t(filter === 'all' ? 'suggestions.list.none' : 'suggestions.list.noneWithStatus')));
    return quietMessageOf(container);
  }

  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));
  for (const [index, suggestion] of suggestions.entries()) {
    // Space between them, without a line
    if (index > 0) container.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
    const { up, down } = votes.get(suggestion.id) ?? { up: 0, down: 0 };
    const text = t('suggestions.list.item', {
      number: suggestion.number,
      // On one line, so a suggestion with line breaks or a heading doesn't take over the list
      text: shorten(suggestion.text.replace(/\s+/g, ' '), LIST_TEXT_LENGTH),
      status: statusText(suggestion.status, t),
      up: formatNumber(up, t),
      down: formatNumber(down, t),
      time: time(suggestion.createdAt, TimestampStyles.RelativeTime),
    });
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(text))
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(manageId('view', suggestion.id))
            .setLabel(t('suggestions.list.open'))
            .setEmoji(buttonIcon('settings'))
            .setStyle(ButtonStyle.Secondary),
        ),
    );
  }

  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));
  if (pages > 1) {
    container.addActionRowComponents(
      buildPageRow(page, pages, (button, target) => listId(filter, target, button === 'goto' ? 'current' : undefined), t, { goto: false, short: true }),
    );
  }
  // Only for one status, so all of them aren't deleted with one press
  if (filter !== 'all') {
    container.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${SUGGESTION_MANAGE_PREFIX}bulk:${filter}`)
          .setLabel(t('suggestions.list.deleteAll', { count: total }))
          .setEmoji(buttonIcon('trash-2'))
          .setStyle(ButtonStyle.Danger),
      ),
    );
  }
  // Suggestions can have mentions in them, which mustn't ping anyone
  return quietMessageOf(container);
}

/** One suggestion with everything about it, and buttons to change its status or delete it. */
export async function renderSuggestionPanel(guild: Guild, suggestion: Suggestion, t: Translate): Promise<ResponsePayload> {
  const votes = await countSuggestionVotes(suggestion.id);
  const post = suggestion.messageId
    ? hyperlink(t('suggestions.list.jump'), messageLink(suggestion.channelId, suggestion.messageId, guild.id))
    : t('suggestions.list.noPost');
  const details = [
    t('suggestions.list.status', { status: statusText(suggestion.status, t) }),
    ...(suggestion.reason ? [t('suggestions.list.reason', { reason: suggestion.reason })] : []),
    ...(suggestion.statusById && suggestion.statusAt
      ? [t('suggestions.list.statusBy', { user: userMention(suggestion.statusById), time: time(suggestion.statusAt, TimestampStyles.RelativeTime) })]
      : []),
    // Staff see who it was even when it's anonymous, like in the status popup
    t(suggestion.anonymous ? 'suggestions.list.authorAnonymous' : 'suggestions.list.author', { user: userMention(suggestion.authorId) }),
    t('suggestions.list.votes', { up: formatNumber(votes.up, t), down: formatNumber(votes.down, t) }),
    t('suggestions.list.posted', { time: time(suggestion.createdAt, TimestampStyles.RelativeTime) }),
    t('suggestions.list.channel', { channel: channelMention(suggestion.channelId) }),
    t('suggestions.list.post', { post }),
    ...(suggestion.threadId ? [t('suggestions.list.thread', { thread: channelMention(suggestion.threadId) })] : []),
  ];

  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(t('suggestions.list.panelTitle', { number: suggestion.number })),
      new TextDisplayBuilder().setContent(suggestion.text),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(details.join('\n')))
    // Large before the controls, like in the settings panels
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(manageId('status', suggestion.id))
          .setLabel(t('suggestions.list.changeStatus'))
          .setEmoji(buttonIcon('pencil'))
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(manageId('delete', suggestion.id))
          .setLabel(t('suggestions.list.delete'))
          .setEmoji(buttonIcon('trash-2'))
          .setStyle(ButtonStyle.Danger),
      ),
      // On a row of its own under everything else, like the way back from a giveaway
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(listId('all', 0))
          .setLabel(t('suggestions.list.back'))
          .setEmoji(buttonIcon('chevron-left'))
          .setStyle(ButtonStyle.Secondary),
      ),
    );
  return quietMessageOf(container);
}

/** The list with a notice that the suggestion is gone, like when someone else deleted it meanwhile. */
const goneList = async (guild: Guild, t: Translate) => withNotice(t('suggestions.list.gone'), 'info', await renderSuggestionList(guild, 'all', t));

/** The buttons of the suggestion list and of a suggestion's panel. Everything they need is in their custom ID, so they never stop working. */
export async function handleSuggestionManageButton(interaction: ButtonInteraction<'cached'>): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  const [action, argument, page] = interaction.customId.slice(SUGGESTION_MANAGE_PREFIX.length).split(':');

  // A popup has to be the answer itself, so it's shown before anything else
  if (action === 'status') {
    const suggestion = argument ? await getGuildSuggestion(interaction.guildId, argument) : null;
    if (!suggestion) return interaction.update(await goneList(interaction.guild, t));
    return interaction.showModal(buildStatusModal(suggestion, authorNameOf(interaction.guild, suggestion), t, statusModalId(suggestion.id)));
  }

  // Answered before anything is looked up, as Discord gives up after 3 seconds. Deleting many posts can take a while
  await interaction.deferUpdate();
  if (action === 'list') {
    if (!isFilter(argument)) return sendError(interaction, t('system.outdated'));
    return interaction.editReply(await renderSuggestionList(interaction.guild, argument, t, Number(page ?? 0) || 0));
  }

  if (action === 'bulk' || action === 'bulkYes' || action === 'bulkKeep') {
    if (!isStatus(argument)) return sendError(interaction, t('system.outdated'));
    if (action === 'bulk') {
      const count = (await countSuggestionsByStatus(interaction.guildId))[argument];
      if (count === 0) return interaction.editReply(await renderSuggestionList(interaction.guild, argument, t));
      return interaction.editReply(
        buildQuestion(
          {
            question: t('suggestions.list.deleteAllQuestion', { count, status: t(`suggestions.status.${argument}`) }),
            confirm: t('suggestions.list.deleteWithPosts'),
            cancel: t('suggestions.list.cancel'),
          },
          { confirm: `${SUGGESTION_MANAGE_PREFIX}bulkYes:${argument}`, cancel: listId(argument, 0) },
          { id: `${SUGGESTION_MANAGE_PREFIX}bulkKeep:${argument}`, label: t('suggestions.list.deleteKeepPosts') },
        ),
      );
    }
    const count = await removeSuggestionsWithStatus(interaction.guild, argument, action === 'bulkYes');
    return interaction.editReply(withNotice(t('suggestions.list.deletedMany', { count }), 'success', await renderSuggestionList(interaction.guild, 'all', t)));
  }

  if (!ACTIONS.includes(action as Action) || !argument) return sendError(interaction, t('system.outdated'));
  const suggestion = await getGuildSuggestion(interaction.guildId, argument);
  if (!suggestion) return interaction.editReply(await goneList(interaction.guild, t));

  switch (action as Action) {
    case 'view':
    case 'status':
      return interaction.editReply(await renderSuggestionPanel(interaction.guild, suggestion, t));

    case 'delete':
      return interaction.editReply(
        buildQuestion(
          {
            question: t('suggestions.list.deleteQuestion', { number: suggestion.number }),
            confirm: t('suggestions.list.deleteWithPost'),
            cancel: t('suggestions.list.cancel'),
          },
          { confirm: manageId('deleteYes', suggestion.id), cancel: manageId('view', suggestion.id) },
          { id: manageId('deleteKeep', suggestion.id), label: t('suggestions.list.deleteKeepPost') },
        ),
      );

    case 'deleteYes':
    case 'deleteKeep':
      await removeSuggestions(interaction.guild, [suggestion], action === 'deleteYes');
      return interaction.editReply(
        withNotice(t('suggestions.list.deleted', { number: suggestion.number }), 'success', await renderSuggestionList(interaction.guild, 'all', t)),
      );
  }
}

/** The status select of the suggestion list. */
export async function handleSuggestionManageSelect(interaction: AnySelectMenuInteraction<'cached'>): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  await interaction.deferUpdate();
  const filter = interaction.values[0];
  if (!isFilter(filter)) return sendError(interaction, t('system.outdated'));
  return interaction.editReply(await renderSuggestionList(interaction.guild, filter, t));
}

/** The status popup of a suggestion's panel: save it like from the post, and show the panel again with what changed. */
export async function handleSuggestionManageModal(interaction: ModalSubmitInteraction): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild() || !interaction.isFromMessage()) return sendError(interaction, t('system.outdated'));
  // Checked again, as the popup isn't a button with permissions of its own, and roles can have changed while it was open
  if (!interaction.memberPermissions.has('ManageGuild')) return sendError(interaction, t('suggestions.manage.staffOnly'));
  await interaction.deferUpdate();

  const answer = readStatusModal(interaction);
  if (!answer) return sendError(interaction, t('system.outdated'));
  const id = interaction.customId.slice(statusModalId('').length);
  const updated = await changeSuggestionStatus(interaction.guild, id, answer.status, answer.reason, interaction.user.id);
  if (!updated) return interaction.editReply(await goneList(interaction.guild, t));
  return interaction.editReply(
    withNotice(
      t('suggestions.manage.saved', { number: updated.number, status: statusText(updated.status, t) }),
      'success',
      await renderSuggestionPanel(interaction.guild, updated, t),
    ),
  );
}
