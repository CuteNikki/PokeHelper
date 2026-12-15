import { userMention, type Client, type Guild } from 'discord.js';

import { addBirthdayTasks, deleteBirthdayTask, endBirthdayRole, getActiveGuildBirthdays, getBirthdayTasks } from 'database/birthday';
import { prisma } from 'database/index';

import type { GuildBirthday } from 'generated/prisma/client';
import { ageInYear, getBirthdayActions, isStillBirthday } from 'utility/birthday/dates';
import { fetchMember } from 'utility/discord';
import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { createResponse } from 'utility/response';
import { canGiveRole } from 'utility/roles';
import { ownsGuild } from 'utility/shards';

type BirthdayTask = Awaited<ReturnType<typeof getBirthdayTasks>>[number];

/**
 * Give out and take away birthday roles and announce birthdays. A birthday that's due is first noted for every server it's celebrated in,
 * then done server by server, so nothing happens twice, and a server that can't be reached gets it on a later run that day.
 */
export async function runBirthdayJob(client: Client) {
  const guildConfigs = await getActiveGuildBirthdays();
  await noteDueBirthdays(guildConfigs);
  await celebrateBirthdays(client, new Map(guildConfigs.map((config) => [config.guildId, config])));
  await removeEndedBirthdayRoles(client);
}

/** Note the birthdays that are due for the servers they're celebrated in, and the roles that are over. */
async function noteDueBirthdays(guildConfigs: GuildBirthday[]) {
  const now = new Date();
  for (const birthday of await prisma.userBirthday.findMany()) {
    const actions = getBirthdayActions(birthday, birthday, now);
    const isPicked = (guildId: string) => birthday.announceInGuildsByDefault || birthday.announceInGuildIds.includes(guildId);
    const idsOf = (configs: GuildBirthday[]) => configs.map((config) => config.guildId);

    try {
      if (actions.giveRole) await addBirthdayTasks(birthday.userId, 'role', actions.year, idsOf(guildConfigs.filter((config) => config.roleId)));
      if (actions.announce) {
        const announcing = guildConfigs.filter((config) => config.channelId && isPicked(config.guildId));
        await addBirthdayTasks(birthday.userId, 'announcement', actions.year, idsOf(announcing));
      }
      if (actions.removeRole) await endBirthdayRole(birthday.userId);
    } catch (error) {
      logger.error(error, `Failed to note the birthday of ${birthday.userId}`);
    }
  }
}

/** Celebrate the noted birthdays in this process's servers. */
async function celebrateBirthdays(client: Client, guildConfigs: Map<string, GuildBirthday>) {
  for (const task of await getBirthdayTasks()) {
    if (!ownsGuild(client, task.guildId)) continue;

    try {
      const config = guildConfigs.get(task.guildId);
      // Turned off meanwhile, or the server couldn't be reached all day
      if (!config || !isStillBirthday(task.birthday, task.year, new Date())) {
        await deleteBirthdayTask(task);
        continue;
      }
      // The server may only be unavailable for a moment, so it's tried again next time
      const guild = client.guilds.cache.get(task.guildId);
      if (!guild?.available) continue;

      if (task.kind === 'role') await giveBirthdayRole(guild, task, config.roleId);
      else await announceBirthday(guild, task, config.channelId);
    } catch (error) {
      logger.error(error, `Failed to celebrate the birthday of ${task.userId} in guild ${task.guildId}`);
    }
  }
}

/** Give the birthday role, if they're on the server. Tried again next time when Discord couldn't be asked about them. */
async function giveBirthdayRole(guild: Guild, task: BirthdayTask, roleId: string | null) {
  const member = roleId && canGiveRole(guild, roleId) ? await fetchMember(guild, task.userId) : null;
  if (member === undefined) return warnUnreachable(guild, task);

  if (member && roleId) {
    // Remembered before it's given, so a role that was given is always taken away when the birthday is over, whatever changes meanwhile.
    // When that can't be saved, the role isn't given and the task stays for next time
    const key = { guildId: guild.id, userId: task.userId };
    await prisma.birthdayRole.upsert({ where: { guildId_userId: key }, create: { ...key, roleId }, update: { roleId } });
    if (!member.roles.cache.has(roleId)) {
      await member.roles.add(roleId).catch((error: unknown) => logger.error(error, `Failed to give the birthday role to ${task.userId} in guild ${guild.id}`));
    }
  }
  await deleteBirthdayTask(task);
}

/** Announce a birthday, if they're on the server. Tried again next time when Discord couldn't be asked about them. */
async function announceBirthday(guild: Guild, task: BirthdayTask, channelId: string | null) {
  const channel = channelId ? guild.channels.cache.get(channelId) : undefined;
  const member = channel?.isSendable() ? (guild.members.cache.get(task.userId) ?? (await fetchMember(guild, task.userId))) : null;
  if (member === undefined) return warnUnreachable(guild, task);

  // Deleted before it's sent, so a crash in between doesn't announce it again and again
  const isStillThere = await deleteBirthdayTask(task);
  if (!isStillThere || !member || !channel?.isSendable()) return;

  // Everyone in the channel sees it, so it's in the server's language
  const t = guildTranslate(guild);
  const { userId, birthday } = task;
  const content = birthday.showAge
    ? t('birthday.announcement.withAge', { user: userMention(userId), age: ageInYear(birthday.date, task.year) })
    : t('birthday.announcement.message', { user: userMention(userId) });
  await channel
    .send({ ...createResponse(content, 'success'), allowedMentions: { users: [userId] } })
    .catch((error: unknown) => logger.error(error, `Failed to announce the birthday of ${userId} in guild ${guild.id}`));
}

const warnUnreachable = (guild: Guild, task: BirthdayTask) =>
  logger.warn(`Discord couldn't be asked about the member ${task.userId} in guild ${guild.id} for their birthday ${task.kind}, trying again next time`);

/**
 * Take away the birthday roles the bot gave for birthdays that are over, and for birthdays that were deleted meanwhile.
 * The role that was given is taken away, even if the server picked another birthday role since or reset its settings.
 */
async function removeEndedBirthdayRoles(client: Client) {
  const [given, active] = await Promise.all([
    prisma.birthdayRole.findMany(),
    prisma.userBirthday.findMany({ where: { roleActive: true }, select: { userId: true } }),
  ]);
  const activeUserIds = new Set(active.map((birthday) => birthday.userId));

  for (const role of given) {
    if (activeUserIds.has(role.userId)) continue;
    // The server may only be unavailable for a moment, so it's tried again next time
    const guild = client.guilds.cache.get(role.guildId);
    if (!guild) continue;

    const member = await fetchMember(guild, role.userId);
    // Discord couldn't be asked, so it's tried again next time, instead of forgetting a role that may still be there
    if (member === undefined) continue;
    if (member?.roles.cache.has(role.roleId)) {
      // Tried once, as a role the bot can't take away anymore, like one moved above its own, would fail every time
      await member.roles
        .remove(role.roleId)
        .catch((error: unknown) => logger.warn(error, `Failed to take away the birthday role ${role.roleId} of ${role.userId} in guild ${guild.id}`));
    }
    await prisma.birthdayRole.delete({ where: { guildId_userId: { guildId: role.guildId, userId: role.userId } } });
  }
}
