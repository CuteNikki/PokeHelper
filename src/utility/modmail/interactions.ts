import {
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  ContainerBuilder,
  escapeMarkdown,
  type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
  subtext,
  TextDisplayBuilder,
  time,
  TimestampStyles,
  type User,
  userMention,
} from 'discord.js';

import {
  blockFromModmail,
  getGuildModmail,
  getOpenTalk,
  getTalk,
  getTalkByThread,
  isBlocked,
  listModmailBlocks,
  type ModmailTalk,
  rateTalk,
  unblockFromModmail,
} from 'database/modmail';

import { formatNumber } from 'utility/duration';
import { getTranslate, guildTranslate, type Translate } from 'utility/i18next';
import { buildTextModal } from 'utility/modal';
import { isModmailStaff, modmailProblem } from 'utility/modmail/access';
import { forgetQuestion, guildsToWriteTo, sendWaiting } from 'utility/modmail/direct';
import { postInModmailLog } from 'utility/modmail/logs';
import { findThread } from 'utility/modmail/relay';
import { closeTalk, toggleTalkClaim, updateCard, writeToMember, writeToStaff } from 'utility/modmail/talks';
import { buildServerQuestion, MODMAIL_ID, modmailNotice, NO_MESSAGE } from 'utility/modmail/view';
import { createResponse, quietMessageOf, sendError, sendResponse } from 'utility/response';
import { ThemeColors } from 'utility/theme';
import { MAX_CLOSE_REASON_LENGTH } from 'utility/tickets/actions';
import { formatStars } from 'utility/tickets/rating';

const TEXT_ID = 'text';
/** The most characters written in a popup, which leaves room for the quote it's shown as. */
const MAX_TEXT_LENGTH = 1500;
/** How many blocked members are listed, the newest. */
const BLOCKS_SHOWN = 20;
const MAX_STARS = 5;

type StaffInteraction = ButtonInteraction<'cached'> | ChatInputCommandInteraction<'cached'> | ModalSubmitInteraction<'cached'>;

// Members

const messageModal = (customId: string, title: string, t: Translate) =>
  buildTextModal({
    customId,
    title,
    label: t('modmail.write.label'),
    placeholder: t('modmail.write.placeholder'),
    inputId: TEXT_ID,
    maxLength: MAX_TEXT_LENGTH,
    paragraph: true,
  });

/** /modmail: write to the staff of the server it's used on, or pick one in DMs. */
export async function askForModmail(interaction: ChatInputCommandInteraction) {
  const t = getTranslate(interaction.locale);
  if (interaction.inCachedGuild()) {
    const { guild, user } = interaction;
    // Checked before the popup, so nobody types for nothing
    const [config, blocked, open] = await Promise.all([getGuildModmail(guild.id), isBlocked(guild.id, user.id), getOpenTalk(guild.id, user.id)]);
    if (!open && modmailProblem(guild, config)) return sendError(interaction, t('modmail.problems.unavailable'));
    if (!open && blocked) return sendError(interaction, t('modmail.problems.blocked'));
    return interaction.showModal(messageModal(`${MODMAIL_ID.form}${guild.id}`, t('modmail.write.titleStaff'), t));
  }
  await interaction.deferReply();
  const guilds = await guildsToWriteTo(interaction.client, interaction.user.id);
  return interaction.editReply(guilds.length > 0 ? buildServerQuestion(guilds, NO_MESSAGE, t) : createResponse(t('modmail.pick.nowhere'), 'info'));
}

/** The popup of /modmail was sent. */
export async function handleModmailForm(interaction: ModalSubmitInteraction) {
  const t = getTranslate(interaction.locale);
  const guild = interaction.client.guilds.cache.get(interaction.customId.slice(MODMAIL_ID.form.length));
  if (!guild) return sendError(interaction, t('modmail.problems.unavailable'));
  const inDms = !interaction.inGuild();
  // In DMs it's from the question which server, which the answer takes the place of
  if (inDms && interaction.isFromMessage()) await interaction.deferUpdate();
  else await interaction.deferReply({ flags: ['Ephemeral'] });
  const result = await writeToStaff(guild, interaction.user, interaction.fields.getTextInputValue(TEXT_ID).trim());
  if ('problem' in result) return interaction.editReply(modmailNotice(t(`modmail.problems.${result.problem}`), 'error'));
  return interaction.editReply(modmailNotice(t(inDms ? 'modmail.pick.sent' : 'modmail.write.sent', { server: escapeMarkdown(guild.name) }), 'success'));
}

/** The server a DM is for was picked. */
export async function handleServerPick(interaction: StringSelectMenuInteraction) {
  const [guildId] = interaction.values;
  const messageId = interaction.customId.slice(MODMAIL_ID.pick.length);
  if (!guildId) return;
  if (messageId !== NO_MESSAGE) return sendWaiting(interaction, messageId, guildId);
  const t = getTranslate(interaction.locale);
  return interaction.showModal(messageModal(`${MODMAIL_ID.form}${guildId}`, t('modmail.write.titleStaff'), t));
}

/** The buttons in a member's DMs, which are only theirs to press. */
export async function handleMemberButton(interaction: ButtonInteraction) {
  const { customId } = interaction;
  const t = getTranslate(interaction.locale);
  if (customId === MODMAIL_ID.cancel) {
    forgetQuestion(interaction.user.id);
    return interaction.update(modmailNotice(t('modmail.pick.cancelled'), 'info'));
  }
  if (customId.startsWith(MODMAIL_ID.send)) {
    const [messageId, guildId] = customId.slice(MODMAIL_ID.send.length).split(':');
    return messageId && guildId ? sendWaiting(interaction, messageId, guildId) : sendError(interaction, t('system.outdated'));
  }
  if (customId.startsWith(MODMAIL_ID.page)) {
    const [messageId, page] = customId.slice(MODMAIL_ID.page.length).split(':');
    if (!messageId) return sendError(interaction, t('system.outdated'));
    await interaction.deferUpdate();
    const guilds = await guildsToWriteTo(interaction.client, interaction.user.id);
    return interaction.editReply(
      guilds.length > 0 ? buildServerQuestion(guilds, messageId, t, Number(page)) : modmailNotice(t('modmail.pick.nowhere'), 'info'),
    );
  }
  if (customId.startsWith(MODMAIL_ID.rate)) return rate(interaction, t);

  const talk = await getTalk(customId.slice(MODMAIL_ID.leave.length));
  if (talk?.userId !== interaction.user.id) return sendError(interaction, t('modmail.actions.notFound'));
  await interaction.deferUpdate();
  if (!(await closeTalk(interaction.client, talk.id, interaction.user.id, null))) return sendError(interaction, t('modmail.actions.alreadyClosed'));
}

/** A star was pressed under the goodbye: save the rating, once, and post it in the log channel. */
async function rate(interaction: ButtonInteraction, t: Translate) {
  const [talkId, stars] = interaction.customId.slice(MODMAIL_ID.rate.length).split(':');
  const rating = Number(stars);
  const talk = talkId ? await getTalk(talkId) : null;
  if (talk?.userId !== interaction.user.id || !Number.isInteger(rating) || rating < 1 || rating > MAX_STARS)
    return sendError(interaction, t('modmail.actions.notFound'));
  if (!(await rateTalk(talk.id, rating))) return interaction.update(modmailNotice(t('modmail.rating.already'), 'info'));
  await interaction.update(modmailNotice(t('modmail.rating.thanks', { stars: formatStars(rating) }), 'success'));

  const guild = interaction.client.guilds.cache.get(talk.guildId);
  if (!guild) return;
  const content = guildTranslate(guild)('modmail.log.rated', { number: talk.number, user: userMention(talk.userId), stars: formatStars(rating) });
  await postInModmailLog(guild, await getGuildModmail(guild.id), content, 'info');
}

// Staff

/** The conversation of the thread or the message something was used on, or null after saying why not: there's none, or they aren't staff. */
async function talkHere(interaction: StaffInteraction, t: Translate, threadId?: string): Promise<ModmailTalk | null> {
  const places = [threadId, interaction.channelId, 'message' in interaction ? interaction.message?.id : null].filter((id) => id !== null && id !== undefined);
  const talk = await getTalkByThread(...places);
  if (talk?.guildId !== interaction.guildId) {
    await sendError(interaction, t('modmail.actions.notHere'));
    return null;
  }
  if (isModmailStaff(interaction.member, talk.channelId)) return talk;
  await sendError(interaction, t('modmail.actions.staffOnly'));
  return null;
}

/** The staff's buttons on a conversation's message. What they do is said in the thread, wherever they were pressed. */
export async function handleStaffButton(interaction: ButtonInteraction<'cached'>) {
  const t = getTranslate(interaction.locale);
  const talk = await talkHere(interaction, t);
  if (!talk) return;
  if (interaction.customId === MODMAIL_ID.close) {
    if (talk.status === 'closed') return sendError(interaction, t('modmail.actions.alreadyClosed'));
    return interaction.showModal(
      buildTextModal({
        customId: `${MODMAIL_ID.closeReason}${talk.threadId}`,
        title: t('modmail.close.title', { number: talk.number }),
        label: t('modmail.close.label'),
        placeholder: t('modmail.close.placeholder'),
        inputId: TEXT_ID,
        maxLength: MAX_CLOSE_REASON_LENGTH,
        optional: true,
        paragraph: true,
      }),
    );
  }
  await interaction.deferUpdate();
  const result = await toggleTalkClaim(interaction.member, talk.id, t);
  if ('error' in result) return sendError(interaction, result.error);
  await updateCard(interaction.guild, result.talk);
  await (await findThread(interaction.client, talk))?.send(modmailNotice(result.notice, 'info'));
}

/** The popup asking why a conversation is closed was sent. */
export async function handleModmailCloseReason(interaction: ModalSubmitInteraction<'cached'>) {
  const t = getTranslate(interaction.locale);
  const talk = await talkHere(interaction, t, interaction.customId.slice(MODMAIL_ID.closeReason.length));
  if (talk) await closeHere(interaction, talk, interaction.fields.getTextInputValue(TEXT_ID).trim() || null, t);
}

async function closeHere(interaction: StaffInteraction, talk: ModmailTalk, reason: string | null, t: Translate) {
  await interaction.deferReply({ flags: ['Ephemeral'] });
  const answer = () => interaction.editReply(createResponse(t('modmail.close.done'), 'success')).catch(() => null);
  const closed = await closeTalk(interaction.client, talk.id, interaction.user.id, reason, answer);
  if (!closed) await interaction.editReply(createResponse(t('modmail.actions.alreadyClosed'), 'error'));
}

export async function closeByCommand(interaction: ChatInputCommandInteraction<'cached'>) {
  const t = getTranslate(interaction.locale);
  const talk = await talkHere(interaction, t);
  if (talk) await closeHere(interaction, talk, interaction.options.getString('reason')?.trim() || null, t);
}

/** Whether modmail is set up and someone is staff there, after telling them if not. */
async function checkStaff(interaction: StaffInteraction, t: Translate): Promise<boolean> {
  const config = await getGuildModmail(interaction.guildId);
  if (!config?.channelId) await sendError(interaction, t('modmail.actions.notSetUp'));
  else if (!isModmailStaff(interaction.member, config.channelId)) await sendError(interaction, t('modmail.actions.staffOnly'));
  else return true;
  return false;
}

/** The staff want to write to a member first. */
export async function askToWrite(interaction: ChatInputCommandInteraction<'cached'>, user: User) {
  const t = getTranslate(interaction.locale);
  if (!(await checkStaff(interaction, t))) return;
  if (user.bot) return sendError(interaction, t('modmail.actions.bot'));
  if (!interaction.options.getMember('user')) return sendError(interaction, t('modmail.actions.notMember'));
  return interaction.showModal(messageModal(`${MODMAIL_ID.write}${user.id}`, t('modmail.write.titleMember', { name: user.displayName }), t));
}

export async function handleWriteForm(interaction: ModalSubmitInteraction<'cached'>) {
  const t = getTranslate(interaction.locale);
  // Checked again, as they may have lost the role while the popup was open
  if (!(await checkStaff(interaction, t))) return;
  await interaction.deferReply({ flags: ['Ephemeral'] });
  const user = await interaction.client.users.fetch(interaction.customId.slice(MODMAIL_ID.write.length));
  const result = await writeToMember(interaction.member, user, interaction.fields.getTextInputValue(TEXT_ID).trim());
  if ('problem' in result) {
    const { problem } = result;
    // The others say it to the member
    const key =
      problem === 'dmsClosed'
        ? 'modmail.message.dmsClosed'
        : problem === 'threads' || problem === 'webhooks'
          ? (`modmail.write.${problem}` as const)
          : (`modmail.problems.${problem}` as const);
    return interaction.editReply(createResponse(t(key), 'error'));
  }
  return interaction.editReply(
    createResponse(t('modmail.write.sentToMember', { user: userMention(user.id), thread: `<#${result.talk.threadId}>` }), 'success'),
  );
}

/** Block a member, which closes their open conversation, or let them write again. */
export async function changeBlock(interaction: ChatInputCommandInteraction<'cached'>, user: User, block: boolean) {
  const t = getTranslate(interaction.locale);
  if (!(await checkStaff(interaction, t))) return;
  await interaction.deferReply({ flags: ['Ephemeral'] });
  const { guildId } = interaction;
  const changed = block ? await blockFromModmail(guildId, user.id, interaction.user.id) : await unblockFromModmail(guildId, user.id);
  const open = block ? await getOpenTalk(guildId, user.id) : null;
  if (open) await closeTalk(interaction.client, open.id, interaction.user.id, null);
  const key = block ? (changed ? 'blocked' : 'alreadyBlocked') : changed ? 'unblocked' : 'notBlocked';
  return interaction.editReply(modmailNotice(t(`modmail.blocks.${key}`, { user: userMention(user.id) }), changed ? 'success' : 'info'));
}

export async function showBlocks(interaction: ChatInputCommandInteraction<'cached'>) {
  const t = getTranslate(interaction.locale);
  if (!(await checkStaff(interaction, t))) return;
  const { blocks, total } = await listModmailBlocks(interaction.guildId, 0, BLOCKS_SHOWN);
  if (total === 0) return sendResponse(interaction, createResponse(t('modmail.blocks.none'), 'info'), { ephemeral: true });
  const lines = blocks.map((block) => {
    const when = time(block.createdAt, TimestampStyles.RelativeTime);
    const about = block.byId ? t('modmail.blocks.by', { user: userMention(block.byId), time: when }) : when;
    return `${userMention(block.userId)}\n${subtext(about)}`;
  });
  const more = total - blocks.length;
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(t('modmail.blocks.title')),
      new TextDisplayBuilder().setContent(lines.join('\n')),
      ...(more > 0 ? [new TextDisplayBuilder().setContent(subtext(t('modmail.blocks.more', { count: more, number: formatNumber(more, t) })))] : []),
    );
  return sendResponse(interaction, quietMessageOf(container), { ephemeral: true });
}
