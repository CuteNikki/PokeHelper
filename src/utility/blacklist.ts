import type { BaseInteraction, Client, Guild, Message } from 'discord.js';

import {
  type BlacklistEntry,
  type BlacklistKind,
  createBlacklistEntry,
  deleteBlacklistEntry,
  endBlacklistEntry,
  getActiveEntries,
  nameBlacklistedServer,
  setBlacklistAppeal,
  type NewBlacklistEntry,
  setBlacklistEnd,
  setBlacklistReason,
} from 'database/blacklist';

import { buildAppealDm, buildLeftDm, buildServerNotice, buildUserNotice } from 'utility/blacklistMessages';
import { CONFIRM_CUSTOM_ID_PREFIX } from 'utility/confirm';
import { getDeveloperIds } from 'utility/developers';
import { HOUR, SECOND } from 'utility/duration';
import { guildTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { KeyedQueue } from 'utility/queue';
import { takeCooldown } from 'utility/rateLimit';
import { logFailure, type ResponsePayload } from 'utility/response';

/**
 * Who can't use the bot anywhere, and which servers it doesn't stay on, decided by its developers on the dashboard's admin page. Someone on
 * it can't use commands, buttons and popups, earns no XP, and what they write isn't counted or passed on. What the bot does for a server and
 * not for them goes on, like its logs, moderation and welcome messages. Each time is an entry of its own, which can run out and stays as
 * their history.
 */

/** The most characters of why someone is on it. */
export const MAX_BLACKLIST_REASON = 400;
/** The most days an entry with an end can last from now, which is as long as a temporary ban. */
export const MAX_BLACKLIST_DAYS = 5 * 365;
/** The most characters of an appeal. */
export const MAX_BLACKLIST_APPEAL = 1000;
/** How long someone writing to the bot isn't told again that they can't. */
const NOTICE_COOLDOWN = HOUR;

/** What /privacy and its buttons start with. */
const PRIVACY = { command: 'privacy', customIds: ['privacy:', `${CONFIRM_CUSTOM_ID_PREFIX}privacy-`] };

/** What's known here about an active entry: why, and when it runs out. */
type Active = Record<BlacklistKind, Map<string, { reason: string | null; expiresAt: Date | null }>>;

/** Who's on it, so every message and click is checked without asking the database. Kept up to date by {@link runBlacklistJob}. */
let active: Active = { user: new Map(), server: new Map() };
/** How many changes were made here, so entries read before one don't undo it. */
let changes = 0;

export async function loadBlacklist() {
  const before = changes;
  const entries = await getActiveEntries();
  if (changes !== before) return;
  const ofKind = (kind: BlacklistKind) => new Map(entries.filter((entry) => entry.kind === kind).map((entry) => [entry.targetId, entry]));
  active = { user: ofKind('user'), server: ofKind('server') };
}

/** Someone's or a server's active entry. One that ran out since it was loaded doesn't count anymore. */
function activeEntry(kind: BlacklistKind, id: string) {
  const entry = active[kind].get(id);
  return entry && (entry.expiresAt === null || entry.expiresAt.getTime() > Date.now()) ? entry : undefined;
}

export const isBlacklistedUser = (userId: string) => activeEntry('user', userId) !== undefined;
export const isBlacklistedServer = (guildId: string) => activeEntry('server', guildId) !== undefined;

/** Whether it's /privacy or one of its buttons, which everyone keeps, as they have the right to download and delete their data. */
function isAboutPrivacy(interaction: BaseInteraction) {
  if (interaction.isCommand()) return interaction.commandName === PRIVACY.command;
  return interaction.isMessageComponent() && PRIVACY.customIds.some((start) => interaction.customId.startsWith(start));
}

/** What's answered in place of an interaction that isn't allowed, or null if it's fine: whoever used it is on the blacklist, or the server they used it on. */
export function blacklistProblem(interaction: BaseInteraction, t: Translate): ResponsePayload | null {
  if (isAboutPrivacy(interaction)) return null;
  const entry = activeEntry('user', interaction.user.id);
  if (entry) return buildUserNotice(entry, t);
  // As an app on their account it can be used on servers the bot isn't on
  return interaction.guildId && isBlacklistedServer(interaction.guildId) ? buildServerNotice(t) : null;
}

/** DMs don't say someone's language, so it's guessed from a server they're on. */
const dmTranslate = (client: Client, userId: string) => guildTranslate(client.guilds.cache.find(({ members }) => members.cache.has(userId)));

/** Tell someone on it that what they wrote isn't passed on, unless they were told a while ago. */
export async function refuseMessage(message: Message) {
  const { author, client, guild } = message;
  const entry = activeEntry('user', author.id);
  if (!entry || takeCooldown('blacklist-notice', author.id, NOTICE_COOLDOWN / SECOND) !== null) return;
  await message
    .reply(buildUserNotice(entry, guild ? guildTranslate(guild) : dmTranslate(client, author.id)))
    .catch((error: unknown) => logger.debug(error, `Couldn't tell ${author.id} that they're on the blacklist`));
}

/** Tell a server's owner why the bot leaves and where to appeal, unless they were told a while ago, like when it's added again and again. */
async function tellOwner(guild: Guild) {
  const entry = activeEntry('server', guild.id);
  if (!entry || takeCooldown('blacklist-left', guild.id, NOTICE_COOLDOWN / SECOND) !== null) return;
  await guild.client.users
    .send(guild.ownerId, buildLeftDm(guild, entry, guildTranslate(guild)))
    .catch((error: unknown) => logger.debug(error, `Couldn't tell the owner of ${guild.id} that it's on the blacklist`));
}

/** Leave a server on the blacklist. One that can't be left right now is left by the next {@link runBlacklistJob}. */
export async function leaveBlacklistedServer(guild: Guild) {
  await nameBlacklistedServer(guild.id, guild.name).catch(logFailure(`Failed to note the name of the blacklisted server ${guild.id}`));
  // Before leaving, as the bot may only write to people it shares a server with
  await tellOwner(guild);
  logger.info(`Leaving ${guild.name} (${guild.id}), which is on the blacklist`);
  await guild.leave().catch(logFailure(`Failed to leave the blacklisted server ${guild.id}`));
}

/** Load what another process changed, and leave the servers on it that this one is still on, like ones that added the bot while it was offline. */
export async function runBlacklistJob(client: Client) {
  await loadBlacklist();
  for (const guild of client.guilds.cache.filter(({ id, available }) => available && isBlacklistedServer(id)).values()) await leaveBlacklistedServer(guild);
}

/** Changes about the same user or server one after another, so they can't end up with two active entries. */
const queue = new KeyedQueue();

/** Change something, and know about it right away. */
async function changing<T>(change: () => Promise<T>): Promise<T> {
  const result = await change();
  changes++;
  await loadBlacklist();
  return result;
}

/** Put someone or a server on it, which ends the entry before it if that's still active. The bot leaves a server right away. */
export async function addToBlacklist(client: Client, entry: Omit<NewBlacklistEntry, 'name'>) {
  const { kind, targetId } = entry;
  const guild = kind === 'server' ? client.guilds.cache.get(targetId) : undefined;
  const created = await queue.run(`${kind}:${targetId}`, () => changing(() => createBlacklistEntry({ ...entry, name: guild?.name ?? null })));
  if (guild) await leaveBlacklistedServer(guild);
  return created;
}

/** Change why. Returns whether the entry was still there. */
export const changeBlacklistReason = (id: string, reason: string | null) => changing(() => setBlacklistReason(id, reason));

/** Change when it runs out, or make it one for good with null. Returns whether it was still active. */
export const changeBlacklistEnd = (id: string, expiresAt: Date | null) => changing(() => setBlacklistEnd(id, expiresAt));

/** End it now, after an appeal or not. Returns whether it was still active. */
export const liftBlacklist = (id: string, moderatorId: string, reason: string | null, isAppealed: boolean) =>
  changing(() => endBlacklistEntry(id, moderatorId, reason, isAppealed));

/** Send an appeal, and tell the bot's developers about it. Returns whether it was sent, as there's only one per entry. */
export async function appealBlacklist(client: Client<true>, entry: BlacklistEntry, authorId: string, text: string) {
  if (!(await setBlacklistAppeal(entry.id, authorId, text))) return false;
  const developers = await getDeveloperIds(client).catch(() => new Set<string>());
  await Promise.all(
    [...developers].map((developerId) =>
      client.users
        .send(developerId, buildAppealDm(entry, authorId, text, dmTranslate(client, developerId)))
        .catch((error: unknown) => logger.debug(error, `Couldn't tell ${developerId} about an appeal`)),
    ),
  );
  return true;
}

/** Delete an entry, which also ends one that's active. Returns whether it was still there. */
export const deleteFromBlacklist = (id: string) => changing(() => deleteBlacklistEntry(id));
