import {
  ActionRowBuilder,
  bold,
  type AnySelectMenuInteraction,
  ButtonBuilder,
  type ButtonInteraction,
  ButtonStyle,
  channelMention,
  ContainerBuilder,
  type Guild,
  hyperlink,
  italic,
  messageLink,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SectionBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  subtext,
  TextDisplayBuilder,
  time,
  TimestampStyles,
  userMention,
  UserSelectMenuBuilder,
} from 'discord.js';

import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import {
  cancelGiveaway,
  countGiveaways,
  countEntries,
  deleteGiveaway,
  getAllWinners,
  getGiveaway,
  leaveGiveaway,
  type Giveaway,
  type GiveawayTab,
  listGiveaways,
} from 'database/giveaways';

import { getGiveawaySettings } from 'settings/giveaway';

import { buildQuestion } from 'utility/confirm';
import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { buttonIcon } from 'utility/emojis';
import { endGiveaway, rerollWinners } from 'utility/giveaways/end';
import { logGiveaway } from 'utility/giveaways/logs';
import { MANAGE_ACTIONS, MANAGE_PREFIX, type ManageAction, manageId } from 'utility/giveaways/ids';
import { openParticipantsId } from 'utility/giveaways/participants';
import { prizeOf } from 'utility/giveaways/prizes';
import { removeOwnReaction, removeReactionOf, takeDownPost } from 'utility/giveaways/reactions';
import { markPostChanged, syncPost } from 'utility/giveaways/sync';
import { getTranslate, type Translate } from 'utility/i18next';
import { quietMessageOf, type ResponsePayload, sendError, withNotice } from 'utility/response';
import { buildPageRow, clampPage } from 'utility/pagination';
import { buildSwitchSection, settingsContext } from 'utility/settings';
import { shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';

export { MANAGE_PREFIX };
const TABS: GiveawayTab[] = ['active', 'ended'];

const numberOf = (giveaway: Giveaway, t: Translate) => (giveaway.number ? t('giveaway.manage.number', { number: formatNumber(giveaway.number, t) }) : '');

/**
 * How many giveaways a page of the list shows. Each takes three of the 40 components a message can have and one for the space
 * above it, and with the rest of the list and a notice above it, like after deleting one, five still fit.
 */
const LIST_PAGE_SIZE = 5;

/** The list's buttons for a tab and page: `list:<tab>:<page>`. The tabs and the current page end in what they are, as previous can lead to the same page. */
const listId = (tab: GiveawayTab, page: number, suffix?: string) => `${MANAGE_PREFIX}list:${tab}:${page}${suffix ? `:${suffix}` : ''}`;

/** A server's running or ended giveaways, a page at a time, each with a button to manage it, and buttons to switch between them. */
export async function renderGiveawayList(guild: Guild, tab: GiveawayTab, t: Translate, requestedPage = 0): Promise<ResponsePayload> {
  const [giveaways, counts, { giveawaysEnabled }] = await Promise.all([listGiveaways(guild.id, tab), countGiveaways(guild.id), getFeatureSwitches(guild.id)]);
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('giveaway.manage.listTitle')))
    // Large, like in the settings panels
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addSectionComponents(
      buildSwitchSection(t('giveaway.manage.enabled.label'), t('giveaway.manage.enabled.description'), giveawaysEnabled, `${MANAGE_PREFIX}toggle:${tab}`, t),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        TABS.map((option) =>
          new ButtonBuilder()
            .setCustomId(listId(option, 0, 'tab'))
            .setLabel(t(`giveaway.manage.tabs.${option}`, { count: formatNumber(counts[option], t) }))
            .setStyle(option === tab ? ButtonStyle.Primary : ButtonStyle.Secondary)
            .setDisabled(option === tab),
        ),
      ),
    );

  if (giveaways.length === 0) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t(`giveaway.manage.none.${tab}`)));
    return quietMessageOf(container);
  }

  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));
  const { page, pages } = clampPage(requestedPage, giveaways.length, LIST_PAGE_SIZE);
  for (const [index, giveaway] of giveaways.slice(page * LIST_PAGE_SIZE, (page + 1) * LIST_PAGE_SIZE).entries()) {
    // Space between them, without a line
    if (index > 0) container.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
    const when = tab === 'active' ? giveaway.endsAt : giveaway.endedAt;
    const text = t(`giveaway.manage.item.${giveaway.status === 'cancelled' ? 'cancelled' : tab}`, {
      prize: shorten(giveaway.prize, 60),
      number: numberOf(giveaway, t),
      channel: channelMention(giveaway.channelId),
      time: when ? time(when, TimestampStyles.RelativeTime) : '?',
      winners: t('giveaway.manage.itemWinners', { count: giveaway.winnerCount }),
      people: t('giveaway.manage.participantCount', { count: giveaway._count.entries }),
    });
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(text))
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(manageId('view', giveaway.id))
            .setLabel(t('giveaway.manage.open'))
            .setEmoji(buttonIcon('settings'))
            .setStyle(ButtonStyle.Secondary),
        ),
    );
  }
  if (pages > 1) {
    container
      .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
      .addActionRowComponents(
        buildPageRow(page, pages, (button, target) => listId(tab, target, button === 'goto' ? 'current' : undefined), t, { goto: false, short: true }),
      );
  }
  // Giveaways are listed with their channel, which mustn't ping anyone
  return quietMessageOf(container);
}

/**
 * How much of the panel's text its winners can take, so it stays below Discord's limit for a whole message with the rest of it,
 * like a long prize. All winners who have to claim fit, the rest is a safety net.
 */
const WINNERS_TEXT_LENGTH = DiscordLimits.messageTextLength - 1000;

/** The panel's lines of an ended giveaway's winners: the ones it has now, as many as fit, and how many were replaced. */
function winnerLines(giveaway: Giveaway, winners: Awaited<ReturnType<typeof getAllWinners>>, t: Translate): string[] {
  const current = winners.filter((winner) => !winner.replacedAt);
  const showPrizes = current.some((winner) => winner.prize !== null);
  const replaced = winners.length - current.length;
  const lines: string[] = [];
  let length = 0;
  for (const [index, winner] of current.entries()) {
    const line = winnerLine(winner, showPrizes ? prizeOf(giveaway, winner) : null, t);
    length += line.length + 1;
    if (length > WINNERS_TEXT_LENGTH) {
      lines.push(t('giveaway.manage.moreWinners', { count: current.length - index }));
      break;
    }
    lines.push(line);
  }
  if (lines.length === 0) lines.push(t('giveaway.manage.noWinners'));
  if (replaced > 0) lines.push(subtext(t('giveaway.manage.replacedCount', { count: replaced })));
  return lines;
}

function winnerLine(winner: Awaited<ReturnType<typeof getAllWinners>>[number], prize: string | null, t: Translate): string {
  const user = winner.userId ? userMention(winner.userId) : t('giveaway.participants.deletedUser');
  const name = prize ? `${user} · ${bold(prize)}` : user;
  // In italics after them, as small text only works at the start of a line
  if (winner.claimedAt) return `- ${name} · ${italic(t('giveaway.manage.winner.claimed'))}`;
  if (winner.claimBy) return `- ${name} · ${italic(t('giveaway.manage.winner.claimBy', { time: time(winner.claimBy, TimestampStyles.RelativeTime) }))}`;
  return `- ${name}`;
}

/** One giveaway with everything about it, and buttons for what can be done with it. */
export async function renderGiveawayPanel(guild: Guild, giveaway: Giveaway, t: Translate): Promise<ResponsePayload> {
  const [{ participants, entries }, winners] = await Promise.all([countEntries(giveaway.id), getAllWinners(giveaway.id)]);
  // Also one whose time is up but that wasn't ended yet, which End now ends right away
  const running = giveaway.status === 'active';
  const status =
    giveaway.status === 'cancelled'
      ? t('giveaway.manage.status.cancelled', { time: time(giveaway.endedAt ?? new Date(), TimestampStyles.RelativeTime) })
      : giveaway.status === 'ended'
        ? t('giveaway.manage.status.ended', { time: time(giveaway.endedAt ?? new Date(), TimestampStyles.RelativeTime) })
        : t('giveaway.manage.status.running', { time: time(giveaway.endsAt ?? new Date(), TimestampStyles.RelativeTime) });
  const post = giveaway.messageId
    ? hyperlink(t('giveaway.manage.jump'), messageLink(giveaway.channelId, giveaway.messageId, guild.id))
    : t('giveaway.manage.noPost');

  const details = [
    t('giveaway.manage.title', { number: numberOf(giveaway, t) }),
    t('giveaway.manage.prize', { prize: giveaway.prize }),
    status,
    t('giveaway.manage.channel', { channel: channelMention(giveaway.channelId) }),
    t('giveaway.manage.post', { post }),
    // Entered by reacting to someone else's message, instead of with the button of its own post
    ...(giveaway.reactionEmoji ? [t('giveaway.manage.reaction', { emoji: giveaway.reactionEmoji })] : []),
    t('giveaway.manage.winnerCount', { count: giveaway.winnerCount }),
    t('giveaway.manage.participants', { count: participants }),
    // Only when bonus entries make them more than one each
    ...(entries !== participants ? [t('giveaway.manage.entries', { count: entries })] : []),
    t('giveaway.manage.host', { host: giveaway.host ?? userMention(giveaway.hostId) }),
    // Only when someone else is named as the host, otherwise it's the same person twice
    ...(giveaway.host ? [t('giveaway.manage.setUpBy', { user: userMention(giveaway.hostId) })] : []),
  ];

  const buttons = running
    ? [
        new ButtonBuilder()
          .setCustomId(manageId('end', giveaway.id))
          .setLabel(t('giveaway.manage.end'))
          .setEmoji(buttonIcon('trophy'))
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(manageId('edit', giveaway.id))
          .setLabel(t('giveaway.manage.edit'))
          .setEmoji(buttonIcon('pencil'))
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(manageId('cancel', giveaway.id))
          .setLabel(t('giveaway.manage.cancel'))
          .setEmoji(buttonIcon('x'))
          .setStyle(ButtonStyle.Danger),
      ]
    : [
        // Only an ended one has winners to replace, not a cancelled one
        ...(giveaway.status === 'ended'
          ? [
              new ButtonBuilder()
                .setCustomId(manageId('reroll', giveaway.id))
                .setLabel(t('giveaway.manage.reroll'))
                .setEmoji(buttonIcon('refresh-cw'))
                .setStyle(ButtonStyle.Primary)
                .setDisabled(!winners.some((winner) => !winner.replacedAt)),
            ]
          : []),
        new ButtonBuilder()
          .setCustomId(manageId('delete', giveaway.id))
          .setLabel(t('giveaway.manage.delete'))
          .setEmoji(buttonIcon('trash-2'))
          .setStyle(ButtonStyle.Danger),
      ];
  buttons.push(
    // Opens the list everyone can see, in a reply of its own, so this panel stays
    new ButtonBuilder()
      .setCustomId(openParticipantsId(giveaway.id))
      .setLabel(t('giveaway.post.participantsButton'))
      .setEmoji(buttonIcon('users'))
      .setStyle(ButtonStyle.Secondary),
  );

  const divider = () => new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small);
  const container = new ContainerBuilder().setAccentColor(ThemeColors.info).addTextDisplayComponents(new TextDisplayBuilder().setContent(details.join('\n')));
  if (giveaway.status === 'ended') {
    container
      .addSeparatorComponents(divider())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent([t('giveaway.manage.winners', { count: giveaway.winnerCount }), ...winnerLines(giveaway, winners, t)].join('\n')),
      );
  }
  // Large before the controls, like in the settings panels
  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));
  if (running && participants > 0) {
    // Like for alts, or someone who broke the rules. They can join again, unless a rule keeps them out
    container.addActionRowComponents(
      new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
        new UserSelectMenuBuilder().setCustomId(manageId('remove', giveaway.id)).setPlaceholder(t('giveaway.manage.removePlaceholder')),
      ),
    );
  }
  container.addActionRowComponents(
    new ActionRowBuilder<ButtonBuilder>().addComponents(buttons),
    // On a row of its own under everything else, like the way back from a case
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(listId(running ? 'active' : 'ended', 0))
        .setLabel(t('giveaway.manage.back'))
        .setEmoji(buttonIcon('chevron-left'))
        .setStyle(ButtonStyle.Secondary),
    ),
  );
  return quietMessageOf(container);
}

const isTab = (value: string | undefined): value is GiveawayTab => TABS.includes(value as GiveawayTab);

/** The buttons of the giveaway list and of a giveaway's panel. Everything they need is in their custom ID, so they never stop working. */
export async function handleManageButton(interaction: ButtonInteraction<'cached'>): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  const [action, argument, page] = interaction.customId.slice(MANAGE_PREFIX.length).split(':');

  // Answered before anything is looked up, as Discord gives up after 3 seconds. Ending can take a while with many participants
  await interaction.deferUpdate();
  if (action === 'list' || action === 'toggle') {
    if (!isTab(argument)) return sendError(interaction, t('system.outdated'));
    if (action === 'toggle') {
      // Running giveaways wait with their draw while it's off, and are drawn once it's on again
      const { giveawaysEnabled } = await getFeatureSwitches(interaction.guildId);
      await setFeatureSwitch(interaction.guildId, 'giveawaysEnabled', !giveawaysEnabled);
    }
    // Lists from before pages have no page, which is the first
    return interaction.editReply(await renderGiveawayList(interaction.guild, argument, t, Number(page ?? 0) || 0));
  }
  if (!MANAGE_ACTIONS.includes(action as ManageAction) || !argument) return sendError(interaction, t('system.outdated'));

  const giveaway = await getGiveaway(interaction.guildId, argument);
  if (!giveaway || giveaway.status === 'draft') {
    return interaction.editReply(withNotice(t('giveaway.manage.gone'), 'info', await renderGiveawayList(interaction.guild, 'active', t)));
  }
  const panelWith = async (notice: string, kind: 'success' | 'info') =>
    interaction.editReply(
      withNotice(notice, kind, await renderGiveawayPanel(interaction.guild, (await getGiveaway(interaction.guildId, giveaway.id)) ?? giveaway, t)),
    );

  switch (action as ManageAction) {
    case 'view':
      return interaction.editReply(await renderGiveawayPanel(interaction.guild, giveaway, t));

    case 'reroll':
      if (giveaway.status !== 'ended') return panelWith(t('giveaway.manage.notEnded'), 'info');
      return interaction.editReply(await renderRerollPicker(interaction.guild, giveaway, t));

    case 'rerollAll': {
      if (giveaway.status !== 'ended') return panelWith(t('giveaway.manage.notEnded'), 'info');
      const current = (await getAllWinners(giveaway.id)).filter((winner) => !winner.replacedAt).map((winner) => winner.id);
      const drawn = await rerollWinners(interaction.guild, giveaway, current, interaction.user.id);
      return panelWith(
        drawn.length > 0 ? t('giveaway.manage.rerolled', { count: drawn.length }) : t('giveaway.manage.nobodyLeft'),
        drawn.length > 0 ? 'success' : 'info',
      );
    }

    case 'edit':
      if (giveaway.status !== 'active') return panelWith(t('giveaway.manage.notRunning'), 'info');
      return interaction.editReply(await getGiveawaySettings(giveaway.id).render(settingsContext(interaction), t));

    case 'end':
      if (giveaway.status !== 'active') return panelWith(t('giveaway.manage.notRunning'), 'info');
      if (await endGiveaway(interaction.guild, giveaway, interaction.user.id)) return panelWith(t('giveaway.manage.ended'), 'success');
      // Ended by someone else meanwhile, or changed while the winners were drawn every time it was tried
      return (await getGiveaway(interaction.guild.id, giveaway.id))?.status === 'active'
        ? panelWith(t('giveaway.manage.changedWhileEnding'), 'info')
        : panelWith(t('giveaway.manage.notRunning'), 'info');

    case 'cancel':
      return interaction.editReply(
        buildQuestion(
          {
            question: t('giveaway.manage.cancelQuestion', { prize: giveaway.prize }),
            confirm: t('giveaway.manage.cancelConfirm'),
            cancel: t('giveaway.manage.keep'),
          },
          { confirm: manageId('cancelYes', giveaway.id), cancel: manageId('view', giveaway.id) },
        ),
      );

    case 'cancelYes':
      if (!(await cancelGiveaway(giveaway.id))) return panelWith(t('giveaway.manage.notRunning'), 'info');
      await syncPost(interaction.guild, giveaway.id);
      await removeOwnReaction(interaction.guild, giveaway);
      await logGiveaway(interaction.guild, 'giveawayCancelled', giveaway, interaction.user.id);
      return panelWith(t('giveaway.manage.cancelled'), 'success');

    case 'delete':
      return interaction.editReply(
        buildQuestion(
          {
            question: t('giveaway.manage.deleteQuestion', { prize: giveaway.prize }),
            confirm: t('giveaway.manage.deleteConfirm'),
            cancel: t('giveaway.manage.keep'),
          },
          { confirm: manageId('deleteYes', giveaway.id), cancel: manageId('view', giveaway.id) },
        ),
      );

    case 'deleteYes':
      // A running one has to be ended or cancelled first, so nobody's entry disappears without a word
      if (giveaway.status === 'active') return panelWith(t('giveaway.manage.stillRunning'), 'info');
      await takeDownPost(interaction.guild, giveaway);
      await deleteGiveaway(interaction.guildId, giveaway.id);
      await logGiveaway(interaction.guild, 'giveawayDeleted', giveaway, interaction.user.id);
      return interaction.editReply(withNotice(t('giveaway.manage.deleted'), 'success', await renderGiveawayList(interaction.guild, 'ended', t)));
  }
}

/** The select of the giveaway list, which opens a giveaway's panel. */
export async function handleManageSelect(interaction: AnySelectMenuInteraction<'cached'>): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  await interaction.deferUpdate();
  const [action, argument] = interaction.customId.slice(MANAGE_PREFIX.length).split(':');
  // The list's select picks a giveaway, the others are about the one in their custom ID
  const giveawayId = action === 'open' ? interaction.values[0] : argument;
  const giveaway = giveawayId ? await getGiveaway(interaction.guildId, giveawayId) : null;
  if (!giveaway || giveaway.status === 'draft') {
    return interaction.editReply(withNotice(t('giveaway.manage.gone'), 'info', await renderGiveawayList(interaction.guild, 'active', t)));
  }

  if (action === 'remove') {
    const userId = interaction.values[0];
    // Their reaction comes off too, or reading the reactions again at the draw would put them back in
    if (userId && giveaway.status === 'active' && !(await removeReactionOf(interaction.guild, giveaway, userId))) {
      return interaction.editReply(withNotice(t('giveaway.manage.cantRemoveReaction'), 'error', await renderGiveawayPanel(interaction.guild, giveaway, t)));
    }
    const removed = !!userId && giveaway.status === 'active' && (await leaveGiveaway(giveaway.id, userId));
    if (removed) markPostChanged(interaction.guildId, giveaway.id);
    const notice = removed ? t('giveaway.manage.removed', { user: userMention(userId) }) : t('giveaway.manage.notEntered');
    return interaction.editReply(withNotice(notice, removed ? 'success' : 'info', await renderGiveawayPanel(interaction.guild, giveaway, t)));
  }

  if (action === 'rerollPick') {
    if (giveaway.status !== 'ended') return interaction.editReply(await renderGiveawayPanel(interaction.guild, giveaway, t));
    const drawn = await rerollWinners(interaction.guild, giveaway, interaction.values, interaction.user.id);
    const notice = drawn.length > 0 ? t('giveaway.manage.rerolled', { count: drawn.length }) : t('giveaway.manage.nobodyLeft');
    return interaction.editReply(withNotice(notice, drawn.length > 0 ? 'success' : 'info', await renderGiveawayPanel(interaction.guild, giveaway, t)));
  }
  return interaction.editReply(await renderGiveawayPanel(interaction.guild, giveaway, t));
}

async function renderRerollPicker(guild: Guild, giveaway: Giveaway, t: Translate): Promise<ResponsePayload> {
  const winners = (await getAllWinners(giveaway.id)).filter((winner) => !winner.replacedAt);
  // All fit in one select, as a giveaway can't have more winners than a select has options
  const listed = winners.slice(0, DiscordLimits.selectOptions);
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('giveaway.manage.rerollQuestion', { prize: giveaway.prize })));
  if (listed.length > 0) {
    container.addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`${MANAGE_PREFIX}rerollPick:${giveaway.id}`)
          .setPlaceholder(t('giveaway.manage.rerollPlaceholder'))
          .setMinValues(1)
          .setMaxValues(listed.length)
          .addOptions(
            listed.map((winner) =>
              new StringSelectMenuOptionBuilder()
                .setValue(winner.id)
                .setLabel(
                  shorten(
                    (winner.userId && guild.members.cache.get(winner.userId)?.displayName) ?? winner.userId ?? t('giveaway.participants.deletedUser'),
                    DiscordLimits.optionLabelLength,
                  ),
                ),
            ),
          ),
      ),
    );
  }
  container.addActionRowComponents(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(manageId('rerollAll', giveaway.id))
        .setLabel(t('giveaway.manage.rerollAll'))
        .setEmoji(buttonIcon('refresh-cw'))
        .setStyle(ButtonStyle.Primary)
        .setDisabled(winners.length === 0),
      new ButtonBuilder().setCustomId(manageId('view', giveaway.id)).setLabel(t('giveaway.manage.back')).setStyle(ButtonStyle.Secondary),
    ),
  );
  return quietMessageOf(container);
}
