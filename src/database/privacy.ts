import { forgetCountingChannel } from 'database/counting';
import { prisma } from 'database/index';
import { forgetGuild } from 'database/guild';
import { forgetUser } from 'database/user';

/**
 * Everything stored about a person and a server, to download it or delete it, as the privacy policy promises.
 * When a table gets a column with a user ID, it belongs here too.
 */

/** The temporary voice lists someone can be on. */
const VOICE_LISTS = ['allowed', 'blocked', 'moderators'] as const;
const onAList = (userId: string) => VOICE_LISTS.map((list) => ({ [list]: { has: userId } }));

/** Everything stored about someone, in every server. Others' data is left out, like who else is on a list they're on. */
export async function getUserData(userId: string) {
  const [
    user,
    birthdayRoles,
    counting,
    countedNumbers,
    runsEnded,
    countingRecords,
    roundsWon,
    voiceChannels,
    voiceSettings,
    onOthersSettings,
    starred,
    casesAbout,
    casesMade,
    giveawayEntries,
    giveawayWins,
    giveawaysSetUp,
    actionsReceived,
    ticketsOpened,
    ticketsIn,
    ticketsHandled,
    modmailTalks,
    modmailHandled,
    modmailBlocks,
    suggestionsMade,
    suggestionVotes,
    suggestionsDecided,
    afkMentionsMade,
    usage,
    changesMade,
    levelingMessages,
    levelingVoice,
    levelingDays,
    blacklistEntries,
    blacklistAppeals,
    blacklistMade,
    feedbackSent,
    feedbackAnswered,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { userId },
      include: {
        birthday: true,
        friendCodes: true,
        levels: true,
        reminders: true,
        actionCounts: true,
        afkMentions: { select: { guildId: true, channelId: true, messageId: true, createdAt: true } },
      },
    }),
    prisma.birthdayRole.findMany({ where: { userId } }),
    prisma.countingUser.findMany({ where: { userId } }),
    prisma.countingEntry.findMany({
      where: { userId },
      select: { guildId: true, number: true, messageId: true, countedAt: true },
      orderBy: { countedAt: 'asc' },
    }),
    prisma.countingRun.findMany({ where: { endedByUserId: userId }, select: { guildId: true, finalNumber: true, endedAt: true } }),
    prisma.guildCounting.findMany({
      where: { OR: [{ highestNumberByUserId: userId }, { lastNumberByUserId: userId }] },
      select: { guildId: true, highestNumberByUserId: true, highestNumber: true, lastNumberByUserId: true, lastNumber: true },
    }),
    prisma.levelingRoundResult.findMany({
      where: { winnerId: userId },
      select: { from: true, to: true, xp: true, roleId: true, round: { select: { guildId: true, name: true, every: true, unit: true } } },
      orderBy: { from: 'asc' },
    }),
    prisma.tempVoiceChannel.findMany({ where: { OR: [{ ownerId: userId }, ...onAList(userId)] } }),
    prisma.tempVoiceSettings.findMany({ where: { userId } }),
    prisma.tempVoiceSettings.findMany({ where: { userId: { not: userId }, OR: onAList(userId) } }),
    prisma.starboardEntry.findMany({ where: { OR: [{ authorId: userId }, { starredBy: { has: userId } }] } }),
    prisma.modCase.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    prisma.modCase.findMany({
      where: { moderatorId: userId, userId: { not: userId } },
      select: { guildId: true, number: true, type: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.giveawayEntry.findMany({
      where: { userId },
      select: { entries: true, createdAt: true, giveaway: { select: { guildId: true, number: true, prize: true, status: true, endedAt: true } } },
    }),
    prisma.giveawayWinner.findMany({
      where: { userId },
      select: {
        drawnAt: true,
        prize: true,
        claimBy: true,
        claimedAt: true,
        replacedAt: true,
        giveaway: { select: { guildId: true, number: true, prize: true, status: true, endedAt: true } },
      },
    }),
    prisma.giveaway.findMany({ where: { hostId: userId }, select: { guildId: true, number: true, prize: true, status: true, createdAt: true } }),
    prisma.actionCount.findMany({ where: { targetId: userId }, select: { userId: true, action: true, count: true, updatedAt: true } }),
    prisma.ticket.findMany({
      where: { openerId: userId },
      select: {
        guildId: true,
        number: true,
        status: true,
        priority: true,
        answers: true,
        rating: true,
        closeReason: true,
        createdAt: true,
        closedAt: true,
        type: { select: { name: true } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.ticket.findMany({ where: { memberIds: { has: userId } }, select: { guildId: true, number: true, status: true, createdAt: true } }),
    prisma.ticket.findMany({
      where: { OR: [{ claimedById: userId }, { closedById: userId }], openerId: { not: userId } },
      select: { guildId: true, number: true, claimedById: true, closedById: true, closedAt: true },
    }),
    prisma.modmailTalk.findMany({
      where: { userId },
      select: { guildId: true, number: true, status: true, rating: true, closeReason: true, createdAt: true, closedAt: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.modmailTalk.findMany({
      where: { OR: [{ startedById: userId }, { claimedById: userId }, { closedById: userId }], userId: { not: userId } },
      select: { guildId: true, number: true, startedById: true, claimedById: true, closedById: true },
    }),
    prisma.modmailBlock.findMany({ where: { userId }, select: { guildId: true, createdAt: true } }),
    prisma.suggestion.findMany({
      where: { authorId: userId },
      select: { guildId: true, number: true, text: true, anonymous: true, status: true, reason: true, statusAt: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.suggestionVote.findMany({
      where: { userId },
      select: { up: true, createdAt: true, updatedAt: true, suggestion: { select: { guildId: true, number: true } } },
    }),
    prisma.suggestion.findMany({
      where: { statusById: userId, authorId: { not: userId } },
      select: { guildId: true, number: true, status: true, statusAt: true },
    }),
    prisma.afkMention.findMany({ where: { authorId: userId }, select: { guildId: true, channelId: true, messageId: true, createdAt: true } }),
    prisma.usageMember.findMany({ where: { userId }, select: { guildId: true, day: true, kind: true, name: true, count: true }, orderBy: { day: 'asc' } }),
    prisma.changeEntry.findMany({
      where: { userId },
      select: { guildId: true, source: true, area: true, action: true, item: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.levelingMessage.findMany({ where: { userId }, orderBy: { sentAt: 'asc' } }),
    prisma.levelingVoice.findMany({ where: { userId }, omit: { id: true, userId: true }, orderBy: { from: 'asc' } }),
    prisma.levelingDay.findMany({ where: { userId }, omit: { userId: true }, orderBy: { day: 'asc' } }),
    prisma.blacklistEntry.findMany({
      where: { kind: 'user', targetId: userId },
      select: {
        number: true,
        reason: true,
        createdAt: true,
        expiresAt: true,
        endedAt: true,
        endReason: true,
        ending: true,
        appealText: true,
        appealedAt: true,
        appealDeniedAt: true,
        appealAnswer: true,
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.blacklistEntry.findMany({
      where: { kind: 'server', appealedById: userId },
      select: { number: true, name: true, appealText: true, appealedAt: true, appealDeniedAt: true, appealAnswer: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.blacklistEntry.findMany({
      where: { OR: [{ moderatorId: userId }, { endedById: userId }, { appealDeniedById: userId }] },
      select: { number: true, moderatorId: true, endedById: true, appealDeniedById: true, createdAt: true, endedAt: true, appealDeniedAt: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.feedback.findMany({
      where: { authorId: userId },
      omit: { id: true, authorId: true, waiting: true },
      include: { messages: { select: { byDeveloper: true, text: true, status: true, createdAt: true }, orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.feedbackMessage.findMany({
      where: { authorId: userId, byDeveloper: true },
      select: { feedback: { select: { number: true } }, text: true, status: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  return {
    userId,
    blacklist: {
      // The times they couldn't use the bot, with why, but not who decided it, which is about someone else
      entries: blacklistEntries,
      // What they wrote for servers they manage
      serverAppeals: blacklistAppeals,
      // Entries they made or ended as a developer, without who they were about or why
      made: blacklistMade.map((entry) => ({
        number: entry.number,
        createdAt: entry.moderatorId === userId ? entry.createdAt : null,
        endedAt: entry.endedById === userId ? entry.endedAt : null,
        appealDeniedAt: entry.appealDeniedById === userId ? entry.appealDeniedAt : null,
      })),
    },
    feedback: {
      // Bug reports and feature requests they sent, with what was written about them, but not which developer answered
      sent: feedbackSent,
      // What they answered as a developer, without who to or what it was about
      answered: feedbackAnswered.map(({ feedback, ...message }) => ({ number: feedback.number, ...message })),
    },
    leveling: {
      allTime: user?.levels ?? [],
      roundsWon: roundsWon.map(({ round, ...win }) => ({ ...round, ...win })),
      days: levelingDays,
      // A line each, as there can be so many that the file would be too big for Discord otherwise
      messages: {
        columns: 'sentAt guildId channelId messageId result baseXp xp',
        list: levelingMessages.map((message) =>
          [message.sentAt.toISOString(), message.guildId, message.channelId, message.messageId, message.result, message.baseXp, message.xp].join(' '),
        ),
      },
      voice: levelingVoice,
    },
    birthday: user?.birthday ?? null,
    friendCodes: user?.friendCodes ?? null,
    reminders: { timezone: user?.reminderTimezone ?? null, list: user?.reminders ?? [] },
    // How often they did actions with others, like hugging them, and how often others did them with them
    actions: { done: user?.actionCounts ?? [], received: actionsReceived },
    birthdayRoles,
    moderation: {
      // Cases about them, with why, but the moderator only as redacted, as who that is is about someone else
      cases: casesAbout.map((modCase) => ({
        ...modCase,
        moderatorId: modCase.moderatorId && modCase.moderatorId !== userId ? 'redacted' : modCase.moderatorId,
      })),
      // Cases they made as a moderator, without who they were about or why, which is about someone else
      made: casesMade,
    },
    giveaways: {
      // Without who else entered or won, which is about someone else
      entries: giveawayEntries,
      wins: giveawayWins,
      setUp: giveawaysSetUp,
    },
    starboard: {
      // Their messages that were starred, with who starred them. What they said is in the posts on Discord, not stored here
      starred: starred.filter((entry) => entry.authorId === userId),
      // Others' messages they starred, without who else did
      gaveStars: starred
        .filter((entry) => entry.authorId !== userId)
        .map((entry) => ({ guildId: entry.guildId, channelId: entry.channelId, messageId: entry.messageId })),
    },
    counting: {
      stats: counting,
      numbers: countedNumbers,
      runsEnded,
      // Only what's theirs: the record or the last number, when they counted it
      records: countingRecords.map((record) => ({
        guildId: record.guildId,
        highestNumber: record.highestNumberByUserId === userId ? record.highestNumber : null,
        lastNumber: record.lastNumberByUserId === userId ? record.lastNumber : null,
      })),
    },
    tickets: {
      // Tickets they opened, with what they answered. What was said in them is in the channels on Discord, not stored here
      opened: ticketsOpened,
      // Others' tickets they were added to, without anything about whose they are
      addedTo: ticketsIn,
      // Others' tickets they handled as staff, without who opened them or why
      handled: ticketsHandled.map((ticket) => ({
        guildId: ticket.guildId,
        number: ticket.number,
        claimed: ticket.claimedById === userId,
        closed: ticket.closedById === userId,
        closedAt: ticket.closedById === userId ? ticket.closedAt : null,
      })),
    },
    modmail: {
      // Their conversations with servers' staff. What was said in them is on Discord, not stored here
      conversations: modmailTalks,
      // Others' conversations they handled as staff, without who with or why
      handled: modmailHandled.map((talk) => ({
        guildId: talk.guildId,
        number: talk.number,
        started: talk.startedById === userId,
        claimed: talk.claimedById === userId,
        closed: talk.closedById === userId,
      })),
      // Servers whose staff they can't write to, without who decided that
      blockedOn: modmailBlocks,
    },
    afk: {
      since: user?.afkSince ?? null,
      reason: user?.afkReason ?? null,
      // Messages that mentioned them while they're away, without who sent them, which is about someone else
      mentioned: user?.afkMentions ?? [],
      // Their messages that mentioned someone who's away, without who, which is about someone else
      mentionedOthers: afkMentionsMade,
    },
    suggestions: {
      // With who gave them their status and the votes left out, which is about someone else
      made: suggestionsMade,
      // Their votes on suggestions, without what was suggested or by whom
      votes: suggestionVotes,
      // Others' suggestions they gave a status as staff, without what was suggested, by whom or why
      decided: suggestionsDecided,
    },
    // How often they used the bot's commands, buttons, menus and popups, per server and day, kept for 90 days
    usage,
    // What they changed on servers they manage, kept for 90 days, without the settings themselves, which are the server's
    changes: changesMade,
    tempVoice: {
      // Channels they own in full, and for others' channels only which lists they're on
      channels: voiceChannels.map((channel) =>
        channel.ownerId === userId
          ? channel
          : { channelId: channel.channelId, guildId: channel.guildId, on: VOICE_LISTS.filter((list) => channel[list].includes(userId)) },
      ),
      savedSettings: voiceSettings,
      onOthersSavedSettings: onOthersSettings.map((settings) => ({
        guildId: settings.guildId,
        on: VOICE_LISTS.filter((list) => settings[list].includes(userId)),
      })),
    },
  };
}

/**
 * Delete everything stored about someone, in every server. Where they're named in a server's data, like as who holds the counting
 * record, their ID is taken out and the rest stays. Channels they own right now stay theirs until they're deleted, as they're in use.
 * Moderation cases stay, about them and made by them, as they're the server's records, which they can't be allowed to wipe. So do
 * giveaways they started, which are the server's too, while their drafts go. They're taken out of giveaways they entered, and as winners
 * only their ID goes, so a giveaway still shows how many won, and a round of the leaderboard how much XP its winner had. Closed tickets they opened are deleted, and open ones lose their answers
 * but stay open, as they're in use. Their modmail is handled like tickets, and servers that blocked them from it still do. In others' tickets, only their ID is taken out, as who claimed or closed them. Their suggestions and
 * votes are deleted, and on others' suggestions only their ID goes, as who gave the status. So do their mentions of others who are
 * away, what's counted of their use of the bot, and the messages and voice time noted for their XP. Their
 * entries on the blacklist stay without their appeals, as otherwise anyone could take themselves off it, and in ones they made only their ID goes.
 * Their bug reports and feature requests are deleted with everything written about them, and in answers they gave as a developer only their ID goes.
 */
export async function deleteUserData(userId: string) {
  const without = (ids: string[]) => ids.filter((id) => id !== userId);

  await prisma.$transaction(async (tx) => {
    // Levels, the birthday, friend codes and the actions they did go with the user
    await tx.user.deleteMany({ where: { userId } });
    await tx.actionCount.deleteMany({ where: { targetId: userId } });
    await tx.birthdayRole.deleteMany({ where: { userId } });
    await tx.countingUser.deleteMany({ where: { userId } });
    await tx.countingEntry.deleteMany({ where: { userId } });
    await tx.countingRun.updateMany({ where: { endedByUserId: userId }, data: { endedByUserId: null } });
    await tx.guildCounting.updateMany({ where: { highestNumberByUserId: userId }, data: { highestNumberByUserId: null } });
    await tx.guildCounting.updateMany({ where: { lastNumberByUserId: userId }, data: { lastNumberByUserId: null } });
    await tx.levelingRoundResult.updateMany({ where: { winnerId: userId }, data: { winnerId: null } });
    await tx.tempVoiceSettings.deleteMany({ where: { userId } });
    await tx.giveawayEntry.deleteMany({ where: { userId } });
    await tx.usageMember.deleteMany({ where: { userId } });
    await tx.changeEntry.deleteMany({ where: { userId } });
    await tx.levelingMessage.deleteMany({ where: { userId } });
    await tx.levelingVoice.deleteMany({ where: { userId } });
    await tx.levelingDay.deleteMany({ where: { userId } });
    // A prize they still had to claim wasn't theirs yet, so its time to claim ends now, and the claim job gives it to someone else
    await tx.giveawayWinner.updateMany({
      where: { userId, claimBy: { not: null }, claimedAt: null, replacedAt: null },
      data: { userId: null, claimBy: new Date() },
    });
    // Other wins stay, so the giveaway still shows how many won
    await tx.giveawayWinner.updateMany({ where: { userId }, data: { userId: null, claimBy: null } });
    await tx.giveaway.deleteMany({ where: { hostId: userId, status: 'draft' } });
    // Forgotten, so their posts aren't updated anymore. The posts are messages in the server, which its moderators can delete
    await tx.starboardEntry.deleteMany({ where: { authorId: userId } });
    // Their stars on others' messages are taken back. The counts on the posts change with the next star
    for (const entry of await tx.starboardEntry.findMany({ where: { starredBy: { has: userId } } })) {
      await tx.starboardEntry.update({ where: { messageId: entry.messageId }, data: { starredBy: without(entry.starredBy) } });
    }

    await tx.ticket.deleteMany({ where: { openerId: userId, status: 'closed' } });
    await tx.ticket.updateMany({ where: { openerId: userId }, data: { answers: [] } });
    await tx.ticket.updateMany({ where: { claimedById: userId }, data: { claimedById: null } });
    await tx.ticket.updateMany({ where: { closedById: userId }, data: { closedById: null } });
    for (const ticket of await tx.ticket.findMany({ where: { memberIds: { has: userId } }, select: { id: true, memberIds: true } })) {
      await tx.ticket.update({ where: { id: ticket.id }, data: { memberIds: without(ticket.memberIds) } });
    }

    // Like tickets: closed ones are deleted, and open ones stay, as they're in use. That a server blocked them stays, as it's the server's
    await tx.modmailTalk.deleteMany({ where: { userId, status: 'closed' } });
    await tx.modmailTalk.updateMany({ where: { startedById: userId }, data: { startedById: null } });
    await tx.modmailTalk.updateMany({ where: { claimedById: userId }, data: { claimedById: null } });
    await tx.modmailTalk.updateMany({ where: { closedById: userId }, data: { closedById: null } });
    await tx.modmailBlock.updateMany({ where: { byId: userId }, data: { byId: null } });
    await tx.blacklistEntry.updateMany({ where: { moderatorId: userId }, data: { moderatorId: null } });
    await tx.blacklistEntry.updateMany({ where: { endedById: userId }, data: { endedById: null } });
    await tx.blacklistEntry.updateMany({ where: { appealDeniedById: userId }, data: { appealDeniedById: null } });
    // An appeal of theirs nobody answered yet is taken back, so another can be written. Of others only what they wrote goes
    const open = { appealedById: userId, endedAt: null, appealDeniedAt: null };
    await tx.blacklistEntry.updateMany({ where: open, data: { appealText: null, appealedAt: null, appealedById: null } });
    await tx.blacklistEntry.updateMany({ where: { appealedById: userId }, data: { appealText: null, appealedById: null } });

    await tx.feedback.deleteMany({ where: { authorId: userId } });
    await tx.feedbackMessage.updateMany({ where: { authorId: userId }, data: { authorId: null } });

    // Their suggestions are forgotten, with their votes. The posts are messages in the server, which its moderators can delete
    await tx.suggestion.deleteMany({ where: { authorId: userId } });
    // Their votes are taken back. The counts on the posts change with the next vote
    await tx.suggestionVote.deleteMany({ where: { userId } });
    await tx.suggestion.updateMany({ where: { statusById: userId }, data: { statusById: null } });
    // Whether they're away and who mentioned them meanwhile go with the user, their mentions of others who are away go here
    await tx.afkMention.deleteMany({ where: { authorId: userId } });

    // Taken off the lists of others
    for (const settings of await tx.tempVoiceSettings.findMany({ where: { OR: onAList(userId) } })) {
      await tx.tempVoiceSettings.update({
        where: { guildId_userId: { guildId: settings.guildId, userId: settings.userId } },
        data: { allowed: without(settings.allowed), blocked: without(settings.blocked), moderators: without(settings.moderators) },
      });
    }
    for (const channel of await tx.tempVoiceChannel.findMany({ where: { ownerId: { not: userId }, OR: onAList(userId) } })) {
      await tx.tempVoiceChannel.update({
        where: { channelId: channel.channelId },
        data: { allowed: without(channel.allowed), blocked: without(channel.blocked), moderators: without(channel.moderators) },
      });
    }
  });
  forgetUser(userId);
}

/**
 * Everything stored about a server: its settings, its members' levels and counting stats, its moderation cases, its giveaways, its tickets,
 * its suggestions, its custom messages, how much it was used by day and what its members did for their XP by day. The numbers of each
 * counting run are left out, as there can be many, like each message and time in voice, and so are the uploaded pictures' data, only named.
 */
export async function getGuildData(guildId: string) {
  const [guild, usage, levelingDays] = await Promise.all([
    findGuildData(guildId),
    prisma.usageDay.findMany({ where: { guildId }, omit: { guildId: true }, orderBy: { day: 'asc' } }),
    prisma.levelingDay.findMany({ where: { guildId }, omit: { guildId: true }, orderBy: { day: 'asc' } }),
  ]);
  return guild && { ...guild, usage, levelingDays };
}

const findGuildData = (guildId: string) =>
  prisma.guild.findUnique({
    where: { guildId },
    include: {
      counting: { include: { runs: true, users: true } },
      birthday: true,
      birthdayRoles: true,
      leveling: { include: { rewards: true, multipliers: true, rounds: { include: { results: true } } } },
      levels: true,
      logs: true,
      starboard: true,
      starboardEntries: true,
      welcomeMessages: true,
      joinRoles: true,
      stickyMessages: true,
      modCases: true,
      giveaways: { include: { roles: true, entries: true, winners: true } },
      ticketPanels: { include: { types: true } },
      tickets: true,
      modmail: true,
      modmailTalks: true,
      modmailBlocks: true,
      suggestionConfig: true,
      suggestions: { include: { votes: true } },
      reactionRoleMenus: { include: { roles: true } },
      tempVoiceCreators: true,
      tempVoiceChannels: true,
      tempVoiceSettings: true,
      customMessages: true,
      // The pictures' data would make the file huge, and they're in the posted messages
      messageFiles: { select: { id: true, name: true, contentType: true, size: true, createdAt: true } },
    },
  });

/** Delete everything stored about a server, as if the bot was just added. Everything else belongs to it and goes with it, but mentions of people who are away. */
export async function deleteGuildData(guildId: string) {
  // Mentions of people who are away belong to them, not the server, so they don't go with it by themselves
  // Neither is usage, which isn't tied to the server's row, as direct messages count too, nor its history, nor what was noted for XP
  await prisma.$transaction([
    prisma.afkMention.deleteMany({ where: { guildId } }),
    prisma.usageHour.deleteMany({ where: { guildId } }),
    prisma.usageDay.deleteMany({ where: { guildId } }),
    prisma.usageMember.deleteMany({ where: { guildId } }),
    prisma.changeEntry.deleteMany({ where: { guildId } }),
    prisma.levelingMessage.deleteMany({ where: { guildId } }),
    prisma.levelingVoice.deleteMany({ where: { guildId } }),
    prisma.levelingDay.deleteMany({ where: { guildId } }),
    // What members wrote to the bot's developers is theirs, so only where it was sent from goes
    prisma.feedback.updateMany({ where: { guildId }, data: { guildId: null } }),
    prisma.guild.deleteMany({ where: { guildId } }),
  ]);
  forgetGuild(guildId);
  forgetCountingChannel(guildId);
}

/** A role the bot gave someone and takes away again later, like a birthday or winner role. */
export interface GivenRole {
  guildId: string;
  userId: string;
  roleId: string;
}

/**
 * The roles the bot gave and would take away later, for someone in every server or for everyone in a server.
 * Deleting the data they're remembered by would leave them on for good, so they're taken away first.
 */
export async function getGivenRoles(where: { userId: string } | { guildId: string }): Promise<GivenRole[]> {
  const [birthdayRoles, rounds] = await Promise.all([
    prisma.birthdayRole.findMany({ where }),
    // Only the last of each round, as the ones before lost the role to the next winner
    prisma.levelingRound.findMany({
      where: 'userId' in where ? { results: { some: { winnerId: where.userId } } } : { guildId: where.guildId },
      select: { guildId: true, results: { orderBy: { from: 'desc' }, take: 1 } },
    }),
  ]);
  const winners = rounds.flatMap(({ guildId, results }) =>
    results.flatMap(({ winnerId, roleId }) =>
      winnerId && roleId && (!('userId' in where) || winnerId === where.userId) ? [{ guildId, userId: winnerId, roleId }] : [],
    ),
  );
  return [...birthdayRoles.map(({ guildId, userId, roleId }) => ({ guildId, userId, roleId })), ...winners];
}
