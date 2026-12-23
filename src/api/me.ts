import { type Client, messageLink } from 'discord.js';

import { asBoolean, asFields, asSnowflake, asText, asUniqueList, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { summaryOf } from 'api/servers';
import type { FriendCodeGameName, MeAnswer, MyBirthday, MyReminder, MyReminderInput, ReminderRepeatName } from 'api/types';

import { prisma } from 'database/index';
import { deleteUserBirthday, getUserBirthday, setUserBirthdayDate, updateUserBirthday } from 'database/birthday';
import { countUserFeedback } from 'database/feedback';
import { getFriendCodes, setFriendCode } from 'database/friendCodes';
import { getUserData } from 'database/privacy';
import {
  createReminder,
  deleteUserReminder,
  getReminderTimezone,
  getUserReminders,
  MAX_REMINDER_TEXT,
  MAX_REMINDERS,
  setReminderTimezone,
  updateUserReminder,
} from 'database/reminders';
import { isHiddenOnWebsite, setHiddenOnWebsite } from 'database/user';

import { goAfk, MAX_AFK_REASON_LENGTH, setBack } from 'utility/afk';
import { parseBirthday } from 'utility/birthday/dates';
import { exampleFriendCode, FRIEND_CODE_GAMES, formatFriendCode, MAX_FRIEND_CODE_INPUT, parseFriendCode } from 'utility/friendCodes';
import { deleteEverythingAbout } from 'utility/privacy';
import { MAX_YEARS_AHEAD, parsePickedTime } from 'utility/reminders/time';
import { resolveTimezone } from 'utility/timezone';

/**
 * What the dashboard shows and changes about whoever is logged in, not tied to a server: their reminders, birthday, friend codes, away
 * status, and their data. Everything here is theirs, so nothing else is checked than that they're who the dashboard says.
 */

const REPEATS: ReminderRepeatName[] = ['daily', 'weekly', 'monthly', 'yearly'];
/** The languages the website is in, as Discord names them, which reminders set there and answers to feedback are sent in. */
const LOCALES: Record<string, string> = { en: 'en-US', de: 'de' };

/** The Discord locale for a language of the website. Only its own ones, not what every object has, like ?locale=constructor. */
export const localeOf = (language: string | null) => (language && Object.hasOwn(LOCALES, language) ? LOCALES[language]! : LOCALES.en!);

/** The longest timezone name taken, longer than any there is. */
const MAX_TIMEZONE_LENGTH = 64;
/** The most servers a birthday is picked to be announced in, as many as someone can be on. */
const MAX_PICKED_SERVERS = 200;

const invalid = () => new ApiError('invalid');

/** The servers they share with the bot, of the ones the dashboard says they're on. */
function sharedServers(client: Client, serverIds: string[]) {
  return serverIds.flatMap((id) => {
    const guild = client.guilds.cache.get(id);
    return guild ? [{ id: guild.id, name: guild.name, icon: summaryOf(guild).icon }] : [];
  });
}

export async function getMe(client: Client, userId: string, serverIds: string[]): Promise<MeAnswer> {
  const [reminders, timezone, birthday, codes, user, hiddenOnWebsite, feedback] = await Promise.all([
    getUserReminders(userId),
    getReminderTimezone(userId),
    getUserBirthday(userId),
    getFriendCodes(userId),
    prisma.user.findUnique({ where: { userId }, select: { afkSince: true, afkReason: true, afkMentions: { orderBy: { createdAt: 'desc' } } } }),
    isHiddenOnWebsite(userId),
    countUserFeedback(userId),
  ]);

  const servers = sharedServers(client, serverIds);
  // Ones picked before that they've left or the dashboard doesn't know are kept, and still shown, so they can be taken out
  for (const guildId of birthday?.announceInGuildIds ?? []) {
    if (!servers.some((server) => server.id === guildId)) servers.push(...sharedServers(client, [guildId]));
  }

  return {
    reminders: reminders.map((reminder): MyReminder => {
      const guild = reminder.guildId ? client.guilds.cache.get(reminder.guildId) : undefined;
      const channel = reminder.channelId ? guild?.channels.cache.get(reminder.channelId) : undefined;
      return {
        id: reminder.id,
        text: reminder.text,
        dueAt: reminder.dueAt.getTime(),
        repeat: reminder.repeat,
        timezone: reminder.timezone,
        delivery: reminder.delivery,
        place: reminder.delivery === 'channel' && guild && channel ? { server: guild.name, channel: channel.name } : null,
      };
    }),
    timezone,
    birthday: birthday && {
      date: birthday.date.toISOString().slice(0, 10),
      // Birthdays from before timezones kept their case are stored in lowercase
      timezone: birthday.timezone ? (resolveTimezone(birthday.timezone) ?? birthday.timezone) : null,
      showAge: birthday.showAge,
      everywhere: birthday.announceInGuildsByDefault,
      serverIds: birthday.announceInGuildIds,
    },
    servers: servers.toSorted((a, b) => a.name.localeCompare(b.name, 'en')),
    friendCodes: Object.fromEntries(FRIEND_CODE_GAMES.map((game) => [game, codes?.[game] ? formatFriendCode(game, codes[game]) : null])) as Record<
      FriendCodeGameName,
      string | null
    >,
    afk: user?.afkSince
      ? {
          since: user.afkSince.getTime(),
          reason: user.afkReason,
          mentions: user.afkMentions.map((mention) => {
            const guild = client.guilds.cache.get(mention.guildId);
            const author = client.users.cache.get(mention.authorId);
            return {
              id: mention.id,
              author: author ? author.displayName : null,
              server: guild?.name ?? null,
              channel: guild?.channels.cache.get(mention.channelId)?.name ?? null,
              url: messageLink(mention.channelId, mention.messageId, mention.guildId),
              at: mention.createdAt.getTime(),
            };
          }),
        }
      : null,
    hiddenOnWebsite,
    feedback,
    limits: {
      reminders: MAX_REMINDERS,
      reminderText: MAX_REMINDER_TEXT,
      yearsAhead: MAX_YEARS_AHEAD,
      afkReason: MAX_AFK_REASON_LENGTH,
      friendCodeExamples: Object.fromEntries(FRIEND_CODE_GAMES.map((game) => [game, exampleFriendCode(game)])) as Record<FriendCodeGameName, string>,
    },
  };
}

const asTimezone = (value: unknown) => {
  const timezone = resolveTimezone(asText(MAX_TIMEZONE_LENGTH)(value));
  if (!timezone) throw invalid();
  return timezone;
};

export async function saveReminderTimezone(userId: string, body: unknown) {
  await setReminderTimezone(userId, asTimezone(asFields(body).timezone));
}

/** A reminder as the page sends it, checked, with when it's due in their timezone. */
export function asReminder(value: unknown, timezone: string, now: Date): MyReminderInput & { dueAt: Date } {
  const sent = asFields(value);
  const text = asText(MAX_REMINDER_TEXT)(sent.text).trim();
  if (!text) throw invalid();
  const date = asText(10)(sent.date);
  const time = asText(5)(sent.time);
  const repeat = orNull((entry) => {
    if (!REPEATS.includes(entry as ReminderRepeatName)) throw invalid();
    return entry as ReminderRepeatName;
  })(sent.repeat);
  if (sent.delivery !== 'dm' && sent.delivery !== 'channel') throw invalid();
  const dueAt = parsePickedTime(date, time, now, timezone);
  // The page doesn't let them pick a time that passed or is too far, unless it passed while they were picking
  if (typeof dueAt === 'string') throw new ApiError(dueAt === 'past' ? 'outdated' : 'invalid');
  return { text, date, time, repeat, delivery: sent.delivery, dueAt };
}

export async function createMyReminder(userId: string, body: unknown, locale: string | null) {
  const saved = await getReminderTimezone(userId);
  // Until they pick one, the one their browser has, which is likelier theirs than UTC, and remembered like /remind does
  const given = saved ? null : orNull(asTimezone)(asFields(body).timezone ?? null);
  const timezone = saved ?? given ?? 'UTC';
  const reminder = asReminder(body, timezone, new Date());
  // Set on the website, where there's no channel, so it's sent by DM
  const created = await createReminder({
    userId,
    text: reminder.text,
    dueAt: reminder.dueAt,
    startAt: reminder.dueAt,
    repeat: reminder.repeat,
    timezone,
    delivery: 'dm',
    locale: localeOf(locale),
  });
  if (!created) throw new ApiError('limit');
  if (given) await setReminderTimezone(userId, given);
}

export async function saveMyReminder(userId: string, id: string, body: unknown) {
  const saved = (await getUserReminders(userId)).find((reminder) => reminder.id === id);
  if (!saved) throw new ApiError('gone');
  // Kept in the timezone it was set in, as that's what it was picked in
  const reminder = asReminder(body, saved.timezone, new Date());
  // One set by DM can't be moved into a channel from here, as there's no channel to pick
  if (reminder.delivery === 'channel' && saved.delivery !== 'channel') throw invalid();
  const isChanged = await updateUserReminder(userId, id, {
    text: reminder.text,
    dueAt: reminder.dueAt,
    startAt: reminder.dueAt,
    repeat: reminder.repeat,
    delivery: reminder.delivery,
  });
  if (!isChanged) throw new ApiError('gone');
}

export async function removeMyReminder(userId: string, id: string) {
  // One that's gone already is what was asked for
  await deleteUserReminder(userId, id);
}

/** Their birthday as the page sends it, checked. */
export function asBirthday(value: unknown, now: Date): Omit<MyBirthday, 'date'> & { date: Date } {
  const sent = asFields(value);
  const date = parseBirthday(asText(10)(sent.date), now);
  if (!date) throw invalid();
  return {
    date,
    timezone: orNull(asTimezone)(sent.timezone),
    showAge: asBoolean(sent.showAge),
    everywhere: asBoolean(sent.everywhere),
    serverIds: asUniqueList(asSnowflake, MAX_PICKED_SERVERS, (id) => id)(sent.serverIds),
  };
}

export async function saveMyBirthday(userId: string, body: unknown) {
  const birthday = asBirthday(body, new Date());
  await setUserBirthdayDate(userId, birthday.date);
  await updateUserBirthday(userId, {
    timezone: birthday.timezone,
    showAge: birthday.showAge,
    announceInGuildsByDefault: birthday.everywhere,
    announceInGuildIds: birthday.serverIds,
  });
}

export async function removeMyBirthday(userId: string) {
  await deleteUserBirthday(userId);
}

/** Their codes as the page sends them: each one as typed, or null for none. */
export function asFriendCodes(value: unknown): Record<FriendCodeGameName, string | null> {
  const sent = asFields(value);
  return Object.fromEntries(
    FRIEND_CODE_GAMES.map((game) => {
      const text = orNull(asText(MAX_FRIEND_CODE_INPUT))(sent[game])?.trim();
      if (!text) return [game, null];
      const code = parseFriendCode(game, text);
      if (!code) throw invalid();
      return [game, code];
    }),
  ) as Record<FriendCodeGameName, string | null>;
}

export async function saveMyFriendCodes(userId: string, body: unknown) {
  const codes = asFriendCodes(body);
  const saved = await getFriendCodes(userId);
  for (const game of FRIEND_CODE_GAMES) {
    if ((saved?.[game] ?? null) !== codes[game]) await setFriendCode(userId, game, codes[game]);
  }
}

export async function saveMyAfk(userId: string, body: unknown) {
  const reason = orNull(asText(MAX_AFK_REASON_LENGTH))(asFields(body).reason)?.trim() || null;
  await goAfk(userId, reason);
}

export const endMyAfk = (userId: string) => setBack(userId);

export async function saveMyWebsite(userId: string, body: unknown) {
  await setHiddenOnWebsite(userId, asBoolean(asFields(body).hidden));
}

/** Everything stored about them, the same as /privacy gives them. */
export async function downloadMyData(userId: string) {
  return { exportedAt: new Date().toISOString(), ...(await getUserData(userId)) };
}

export const deleteMyData = (client: Client, userId: string) => deleteEverythingAbout(client, userId);
