import {
  ApplicationIntegrationType,
  ContainerBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  channelMention,
  ChatInputCommandInteraction,
  InteractionContextType,
  messageLink,
  SlashCommandBuilder,
  time,
  TimestampStyles,
  userMention,
} from 'discord.js';
import { getTranslate, type Translate } from 'utility/i18next';

import { Command } from 'classes/base/command';

import { getCounting } from 'database/counting';
import { getCountingUser, getCurrentRun, getEntriesForNumbers, getRunCount, getRunNumber } from 'database/countingStats';

import type { CountingRun, GuildCounting } from 'generated/prisma/client';
import { buildCountingLeaderboard, buildCountingRuns } from 'utility/counting/pages';
import { accuracy, formatLives, getMilestones, nextMilestone } from 'utility/counting/rules';
import { DAY, formatNumber, HOUR } from 'utility/duration';
import { createResponse, quietMessageOf, sendError, sendResponse } from 'utility/response';
import { ThemeColors } from 'utility/theme';

/** How many milestones the info shows, the most recent ones. */
const SHOWN_MILESTONES = 5;

export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setName('counting')
    .setDescription('See how the counting game is going')
    .addSubcommand((cmd) => cmd.setName('info').setDescription('The current run, its milestones and the records'))
    .addSubcommand((cmd) => cmd.setName('leaderboard').setDescription('The members who counted the most'))
    .addSubcommand((cmd) =>
      cmd
        .setName('user')
        .setDescription("A member's counting stats")
        .addUserOption((option) => option.setName('user').setDescription('The member to show. Defaults to yourself').setRequired(false)),
    )
    .addSubcommand((cmd) => cmd.setName('runs').setDescription('The most recent runs and how they ended')),
  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    // Replies to the person who used the command, so in their language, even though everyone can see them
    const t = getTranslate(interaction.locale);

    const counting = await getCounting(interaction.guildId);
    if (!counting) return sendError(interaction, t('counting.none'));

    switch (interaction.options.getSubcommand()) {
      case 'info':
        return sendResponse(interaction, quietMessageOf(sectioned(await buildInfo(counting, t))));
      case 'leaderboard':
        return sendResponse(interaction, await buildCountingLeaderboard(counting.guildId, 0, t));
      case 'user':
        return reply(interaction, await buildUser(counting.guildId, interaction.options.getUser('user')?.id ?? interaction.user.id, t));
      case 'runs':
        return sendResponse(interaction, await buildCountingRuns(counting.guildId, 0, t));
    }
  },
});

/** Reply publicly, without pinging anyone that's mentioned. */
const reply = (interaction: ChatInputCommandInteraction<'cached'>, lines: string[]) =>
  sendResponse(interaction, { ...createResponse(lines.join('\n'), 'info'), allowedMentions: { parse: [] } });

/** Sections with a divider between them, like the user and server info. */
function sectioned(sections: string[][]): ContainerBuilder {
  const container = new ContainerBuilder().setAccentColor(ThemeColors.info);
  sections.forEach((lines, index) => {
    if (index > 0) container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')));
  });
  return container;
}

/** The overview, the current run, its milestones and the records, each a section of its own. */
async function buildInfo(counting: GuildCounting, t: Translate): Promise<string[][]> {
  const [run, runCount] = await Promise.all([getCurrentRun(counting.guildId), getRunCount(counting.guildId)]);

  const sections = [
    [
      t('counting.info.title'),
      t('counting.info.channel', { channel: channelMention(counting.channelId) }),
      t('counting.info.next', { next: formatNumber(counting.lastNumber + 1, t) }),
    ],
  ];

  if (!run || counting.lastNumber === 0) {
    sections.push([t('counting.info.notStarted', { channel: channelMention(counting.channelId) })]);
  } else {
    sections.push(
      [t('counting.info.currentRun', { run: formatNumber(await getRunNumber(counting.guildId, run.id), t) }), ...describeCurrentRun(counting, run, t)],
      await describeMilestones(counting, run, t),
    );
  }

  if (counting.highestNumber > 0 && counting.highestNumberByUserId && counting.highestNumberAt) {
    const highest = {
      number: formatNumber(counting.highestNumber, t),
      user: userMention(counting.highestNumberByUserId),
      time: time(counting.highestNumberAt, TimestampStyles.ShortDate),
    };
    sections.push([
      t('counting.info.records'),
      // Without a link once the game moved to another channel, as the message is in the old one
      counting.highestNumberMessageId
        ? t('counting.info.highest', { ...highest, link: messageLink(counting.channelId, counting.highestNumberMessageId, counting.guildId) })
        : t('counting.info.highestNoLink', highest),
      t('counting.info.runs', { count: runCount }),
    ]);
  }

  return sections;
}

/** How far the run got, when it started, how fast it's going and who counted last. */
function describeCurrentRun(counting: GuildCounting, run: CountingRun, t: Translate): string[] {
  const number = formatNumber(counting.lastNumber, t);
  // The count links to the message that counted it, so the last counted line needs no link of its own
  const lines = [
    counting.lastNumberMessageId
      ? t('counting.info.countedLink', { number, link: messageLink(counting.channelId, counting.lastNumberMessageId, counting.guildId) })
      : t('counting.info.counted', { number }),
  ];

  // A run from before tracking is measured from the first number counted since, as its start is unknown
  const since = run.startedAt
    ? { at: run.startedAt, number: 0, key: 'counting.info.started' as const }
    : run.trackedAt && run.trackedFrom !== null
      ? { at: run.trackedAt, number: run.trackedFrom, key: 'counting.info.trackedSince' as const }
      : null;

  if (since) {
    lines.push(t(since.key, { time: time(since.at, TimestampStyles.FullDateShortTime), relative: time(since.at, TimestampStyles.RelativeTime) }));

    const counted = Math.max(counting.lastNumber - since.number, 0);
    const elapsed = Date.now() - since.at.getTime();
    if (elapsed >= DAY) lines.push(t('counting.info.pacePerDay', { pace: formatNumber(Math.round(counted / (elapsed / DAY)), t) }));
    else if (elapsed >= HOUR) lines.push(t('counting.info.pacePerHour', { pace: formatNumber(Math.round(counted / (elapsed / HOUR)), t) }));
  } else {
    lines.push(t('counting.info.startedUnknown'));
  }
  // With a single life there's nothing to show, the next mistake simply resets
  if (counting.maxLives !== null && counting.maxLives > 1) lines.push(t('counting.info.lives', { lives: formatLives(counting.livesLeft, counting.maxLives) }));

  if (counting.lastNumberByUserId && counting.lastNumberAt) {
    lines.push(
      t('counting.info.lastCounted', { user: userMention(counting.lastNumberByUserId), relative: time(counting.lastNumberAt, TimestampStyles.RelativeTime) }),
    );
  }

  return lines;
}

/** The most recent milestones of the run, who counted them and when, and the next one. */
async function describeMilestones(counting: GuildCounting, run: CountingRun, t: Translate): Promise<string[]> {
  // Only milestones counted since tracking started have an entry
  const entries = await getEntriesForNumbers(run.id, getMilestones(counting.lastNumber).slice(-SHOWN_MILESTONES));
  return [
    t('counting.info.milestones'),
    ...entries.map((entry) =>
      t('counting.info.milestone', {
        number: formatNumber(entry.number, t),
        link: messageLink(entry.channelId, entry.messageId, counting.guildId),
        user: userMention(entry.userId),
        time: time(entry.countedAt, TimestampStyles.ShortDate),
      }),
    ),
    t('counting.info.nextMilestone', { number: formatNumber(nextMilestone(counting.lastNumber), t) }),
  ];
}

async function buildUser(guildId: string, userId: string, t: Translate): Promise<string[]> {
  const stats = await getCountingUser(guildId, userId);
  if (!stats || (stats.counted === 0 && stats.mistakes === 0)) return [t('counting.user.none', { user: userMention(userId) })];

  return [
    t('counting.user.title'),
    t('counting.user.member', { user: userMention(userId) }),
    ...(stats.rank !== null ? [t('counting.user.rank', { rank: formatNumber(stats.rank, t) })] : []),
    t('counting.user.counted', { counted: formatNumber(stats.counted, t) }),
    t('counting.user.mistakes', { mistakes: formatNumber(stats.mistakes, t) }),
    t('counting.user.accuracy', { accuracy: formatNumber(accuracy(stats.counted, stats.mistakes), t, { maximumFractionDigits: 1 }) }),
    ...(stats.lastCountedAt ? [t('counting.user.lastCounted', { relative: time(stats.lastCountedAt, TimestampStyles.RelativeTime) })] : []),
  ];
}
