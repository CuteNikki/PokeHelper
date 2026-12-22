import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  escapeMarkdown,
  type Guild,
  type GuildMember,
  roleMention,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  subtext,
  TextDisplayBuilder,
  ThumbnailBuilder,
  time,
  TimestampStyles,
  type User,
  userMention,
} from 'discord.js';

import type { GuildModmail, ModmailTalk } from 'database/modmail';

import { DiscordLimits } from 'utility/discordLimits';
import { formatNumber } from 'utility/duration';
import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { buildPageRow, clampPage, type PageButton } from 'utility/pagination';
import { messageOf, quietMessageOf, type ResponsePayload } from 'utility/response';
import { quote, shorten } from 'utility/text';
import { type ResponseKind, ThemeColors } from 'utility/theme';

/** Custom IDs of modmail's buttons, selects and popups. The staff's find their conversation by the thread, the members' carry it. */
export const MODMAIL_ID = {
  prefix: 'modmail:',
  claim: 'modmail:claim',
  close: 'modmail:close',
  /** The popup asking why it's closed, followed by the thread's ID. */
  closeReason: 'modmail:close-reason:',
  /** A member closes their conversation, followed by its ID. */
  leave: 'modmail:leave:',
  /** Send a DM on to a server, followed by the DM's ID and the server's. */
  send: 'modmail:send:',
  /** Pick the server a DM is for, followed by the DM's ID, or {@link NO_MESSAGE} to write one in a popup. */
  pick: 'modmail:pick:',
  /** Another page of the servers to pick from, followed by the DM's ID like above, the page and which button it is. */
  page: 'modmail:page:',
  cancel: 'modmail:cancel',
  /** A member's popup to write to a server, followed by its ID. */
  form: 'modmail:form:',
  /** The staff's popup to write to a member, followed by their ID. */
  write: 'modmail:write:',
  /** Followed by the conversation's ID and the stars. */
  rate: 'modmail:rate:',
} as const;

/** In place of a DM's ID when there's none yet. */
export const NO_MESSAGE = 'none';

/** The most characters of a greeting. */
export const MAX_GREETING_LENGTH = 1000;

/** A notice in a thread or a DM, which never pings anyone. */
export function modmailNotice(content: string, kind: ResponseKind): ResponsePayload {
  return quietMessageOf(new ContainerBuilder().setAccentColor(ThemeColors[kind]).addTextDisplayComponents(new TextDisplayBuilder().setContent(content)));
}

/** The small line above a staff's message in the DMs: who wrote it and for which server, or only the server. */
export const senderLine = (guild: Guild, staff: GuildMember | null, t: Translate) =>
  subtext(
    staff
      ? t('modmail.message.fromStaff', { name: escapeMarkdown(staff.displayName), server: escapeMarkdown(guild.name) })
      : t('modmail.message.fromServer', { server: escapeMarkdown(guild.name) }),
  );

/**
 * The message a conversation's thread is started on, in the staff's channel: who's writing and how it stands. It's edited as that changes,
 * so the channel is a list of all conversations.
 */
export function buildTalkCard(
  talk: Pick<ModmailTalk, 'number' | 'userId' | 'status' | 'startedById' | 'claimedById' | 'closedById' | 'closeReason'>,
  user: User,
  member: GuildMember | null,
  earlier: number,
  t: Translate,
  pingRoleIds: string[] = [],
): ResponsePayload {
  const about = [
    t('modmail.card.member', { user: userMention(talk.userId) }),
    t('modmail.card.created', { time: time(user.createdAt, TimestampStyles.RelativeTime) }),
    member?.joinedAt ? t('modmail.card.joined', { time: time(member.joinedAt, TimestampStyles.RelativeTime) }) : t('modmail.card.notMember'),
    ...(earlier > 0 ? [t('modmail.card.earlier', { count: earlier, number: formatNumber(earlier, t) })] : []),
    ...(talk.startedById ? [t('modmail.card.startedBy', { user: userMention(talk.startedById) })] : []),
  ];
  const isOpen = talk.status === 'open';
  const state = isOpen
    ? [talk.claimedById ? t('modmail.card.claimedBy', { user: userMention(talk.claimedById) }) : t('modmail.card.unclaimed')]
    : [
        talk.closedById ? t('modmail.card.closedBy', { user: userMention(talk.closedById) }) : t('modmail.card.closed'),
        ...(talk.closeReason ? [quote(talk.closeReason)] : []),
      ];

  const container = new ContainerBuilder()
    .setAccentColor(isOpen ? (talk.claimedById ? ThemeColors.success : ThemeColors.info) : ThemeColors.warning)
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(t('modmail.card.title', { name: escapeMarkdown(user.displayName), number: talk.number })),
          new TextDisplayBuilder().setContent(about.join('\n')),
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ extension: 'png', size: 256 }))),
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(state.join('\n')));
  if (isOpen) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(subtext(t('modmail.card.hint')))).addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(MODMAIL_ID.close).setLabel(t('modmail.buttons.close')).setEmoji(buttonIcon('lock')).setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(MODMAIL_ID.claim)
          .setLabel(t(talk.claimedById ? 'modmail.buttons.unclaim' : 'modmail.buttons.claim'))
          .setEmoji(buttonIcon('hand'))
          .setStyle(ButtonStyle.Secondary),
      ),
    );
  }
  const payload = messageOf(container);
  return {
    ...payload,
    components: [...(pingRoleIds.length > 0 ? [new TextDisplayBuilder().setContent(pingRoleIds.map((id) => roleMention(id)).join(' '))] : []), container],
    allowedMentions: { roles: pingRoleIds },
  };
}

/** What a member reads once their conversation started, with a button to close it. */
export function buildGreeting(guild: Guild, talk: Pick<ModmailTalk, 'id'>, config: Pick<GuildModmail, 'greeting'> | null, t: Translate): ResponsePayload {
  return messageOf(
    new ContainerBuilder()
      .setAccentColor(ThemeColors.success)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${t('modmail.greeting.title', { server: escapeMarkdown(guild.name) })}\n${config?.greeting ?? t('modmail.greeting.default')}`,
        ),
        new TextDisplayBuilder().setContent(subtext(t('modmail.greeting.hint'))),
      )
      .addActionRowComponents(leaveRow(talk, t)),
  );
}

export const leaveRow = (talk: Pick<ModmailTalk, 'id'>, t: Translate) =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${MODMAIL_ID.leave}${talk.id}`)
      .setLabel(t('modmail.buttons.leave'))
      .setEmoji(buttonIcon('lock'))
      .setStyle(ButtonStyle.Secondary),
  );

/** Asks which server a DM is for: a button when there's only one, so nothing is sent by accident, or a select, in pages if they don't fit. */
export function buildServerQuestion(guilds: Guild[], messageId: string, t: Translate, requestedPage = 0): ResponsePayload {
  const cancel = new ButtonBuilder().setCustomId(MODMAIL_ID.cancel).setLabel(t('modmail.pick.cancel')).setStyle(ButtonStyle.Secondary);
  const container = new ContainerBuilder().setAccentColor(ThemeColors.info);
  const [only] = guilds;
  if (only && guilds.length === 1 && messageId !== NO_MESSAGE) {
    container
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('modmail.pick.one', { server: escapeMarkdown(only.name) })))
      .addActionRowComponents(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`${MODMAIL_ID.send}${messageId}:${only.id}`)
            .setLabel(t('modmail.pick.send'))
            .setEmoji(buttonIcon('send'))
            .setStyle(ButtonStyle.Primary),
          cancel,
        ),
      );
  } else {
    const { page, pages } = clampPage(requestedPage, guilds.length, DiscordLimits.selectOptions);
    const start = page * DiscordLimits.selectOptions;
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('modmail.pick.several'))).addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`${MODMAIL_ID.pick}${messageId}`)
          .setPlaceholder(t('modmail.pick.placeholder'))
          .addOptions(
            guilds
              .slice(start, start + DiscordLimits.selectOptions)
              .map((guild) => ({ label: shorten(guild.name, DiscordLimits.optionLabelLength), value: guild.id })),
          ),
      ),
    );
    if (pages > 1) {
      const customId = (button: PageButton, target: number) => `${MODMAIL_ID.page}${messageId}:${target}:${button}`;
      container.addActionRowComponents(buildPageRow(page, pages, customId, t, { goto: false, short: true }));
    }
    container.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(cancel));
  }
  return messageOf(container);
}

const MAX_STARS = 5;

/**
 * What a member reads once their conversation is closed, with stars to rate it if the server asks for that. Someone who was blocked can't
 * write again, so they're neither told they can nor asked how it was.
 */
export function buildGoodbye(
  guild: Guild,
  talk: Pick<ModmailTalk, 'id' | 'userId' | 'closedById' | 'closeReason'>,
  { rating, isBlocked }: { rating: boolean; isBlocked: boolean },
  t: Translate,
): ResponsePayload {
  const server = escapeMarkdown(guild.name);
  const text = [
    t('modmail.closed.title', { server }),
    talk.closedById === talk.userId ? t('modmail.closed.byYou') : talk.closedById ? t('modmail.closed.byStaff') : t('modmail.closed.inactive'),
    talk.closeReason && talk.closedById !== talk.userId ? quote(talk.closeReason) : null,
  ];
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.warning)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(text.filter((line) => line !== null).join('\n')));
  if (rating && !isBlocked) {
    container
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('modmail.rating.question')))
      .addActionRowComponents(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          Array.from({ length: MAX_STARS }, (_, index) =>
            new ButtonBuilder()
              .setCustomId(`${MODMAIL_ID.rate}${talk.id}:${index + 1}`)
              .setLabel(String(index + 1))
              .setEmoji('⭐')
              .setStyle(ButtonStyle.Secondary),
          ),
        ),
      );
  }
  if (!isBlocked) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(subtext(t('modmail.closed.again'))));
  return messageOf(container);
}
