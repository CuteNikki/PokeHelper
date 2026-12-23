import { createHash, timingSafeEqual } from 'node:crypto';

import type { Client } from 'discord.js';
import { t } from 'i18next';

import { requireAccess, requireRecentAccess } from 'api/access';
import { describeAnyServer, listAllServers, listAnyMembers } from 'api/admin';
import {
  createBlacklistEntryHere,
  denyAppeal,
  getBlacklistEntryPage,
  getBlacklistPage,
  getMyBlacklist,
  liftBlacklistEntry,
  removeBlacklistEntry,
  saveBlacklistEnd,
  saveBlacklistReason,
  sendMyAppeal,
} from 'api/blacklist';
import { getAdminUsage, getAnyInsights, getInsights, getPublicInsights } from 'api/insights';
import { asSnowflake } from 'api/content';
import { drawCard } from 'api/drawCard';
import { getBirthdays, saveBirthdays } from 'api/birthdays';
import { getCountingSettings, saveCountingSettings } from 'api/counting';
import { getGlobalLeaderboard, getPublicCounting } from 'api/countingLeaderboard';
import {
  createCustomMessageHere,
  discardCustomMessageChanges,
  getCustomMessageList,
  getCustomMessagePage,
  postCustomMessageHere,
  removeCustomMessageHere,
  saveCustomMessagePage,
  showPicture,
  uploadPicture,
} from 'api/customMessages';
import { ApiError } from 'api/error';
import {
  answerFeedbackItem,
  getFeedbackItem,
  getFeedbackPage,
  getMyFeedback,
  getMyFeedbackItem,
  markFeedbackRead,
  removeFeedbackItem,
  removeMyFeedback,
  replyToMyFeedback,
  sendMyFeedback,
} from 'api/feedback';
import { switchFeature } from 'api/features';
import {
  cancelGiveawayHere,
  createGiveawayHere,
  endGiveawayHere,
  getGiveawayList,
  getGiveawayPage,
  removeGiveaway,
  rerollGiveawayHere,
  saveGiveawayPage,
  saveGiveawaysSwitch,
  startGiveawayHere,
} from 'api/giveaways';
import { getPublicLeaderboard } from 'api/leaderboard';
import { searchPublicServers } from 'api/publicServers';
import {
  createMyReminder,
  deleteMyData,
  downloadMyData,
  endMyAfk,
  getMe,
  removeMyBirthday,
  removeMyReminder,
  saveMyAfk,
  saveMyBirthday,
  saveMyFriendCodes,
  saveMyReminder,
  saveMyWebsite,
  saveReminderTimezone,
} from 'api/me';
import { guildIdOf, saveLeaderboardAddress } from 'api/leaderboardAddress';
import { getGlobalLeveling } from 'api/levelingLeaderboard';
import { getLeveling, saveLeveling } from 'api/leveling';
import { getActivity, getMemberActivity } from 'api/levelingActivity';
import { getLevelingMessages, saveLevelingMessagesHere } from 'api/levelingMessages';
import { createRoundHere, getRoundList, getRoundPage, removeRound, saveRoundPage } from 'api/levelingRounds';
import { getLogSettings, saveLogSettings } from 'api/logs';
import {
  createRoleMenuHere,
  getRoleMenuList,
  getRoleMenuPage,
  moveRoleMenuTo,
  postRoleMenuAgain,
  removeRoleMenu,
  saveRoleMenuPage,
  saveRoleMenusSwitch,
} from 'api/roleMenus';
import { cancelRoleJob, countRoleChange, getRoleJob, getRoleTools, pickRandomMembers, startRoleChange } from 'api/roleTools';
import { describeBot, describeHome, describeServer, describeStatus, listServers } from 'api/servers';
import { getBotLookPage, saveBotLookPage } from 'api/botLook';
import { getStarboardSettings, saveStarboardSettings } from 'api/starboard';
import { getModmailSettings, saveModmailSettings } from 'api/modmail';
import {
  getSuggestionList,
  getSuggestionPage,
  getSuggestionSettings,
  removeSuggestionHere,
  removeSuggestionsHere,
  saveSuggestionSettings,
  saveSuggestionStatus,
} from 'api/suggestions';
import { getCommandPermissions, noteCommandPermissions, searchMembers } from 'api/commands';
import { getHistory, withHistory } from 'api/history';
import { createTagHere, getTagList, getTagPage, removeTag, saveTagPage } from 'api/tags';
import { getOverview } from 'api/overview';
import { getCaseList, getCasePage, liftCaseHere, removeCase, saveCaseEnd, saveCaseReason } from 'api/cases';
import { getStickies, saveStickies } from 'api/sticky';
import { createSocialAlertHere, getSocialAlertList, getSocialAlertPage, removeSocialAlert, saveSocialAlertPage } from 'api/socialAlerts';
import { getStats, saveStats } from 'api/statsChannels';
import { getTempVoice, saveTempVoice } from 'api/tempVoice';
import {
  createTicketPanelHere,
  createTicketTypeHere,
  getTicketPanelList,
  getTicketPanelPage,
  getTicketTypePage,
  postTicketPanelAgain,
  removeTicketPanel,
  removeTicketType,
  saveTicketPanelPage,
  saveTicketsSwitch,
  saveTicketTypePage,
} from 'api/tickets';
import { getWelcome, saveWelcome, testWelcome } from 'api/welcome';

import { getFeatureStates } from 'database/features';

import { isBlacklistedUser } from 'utility/blacklist';
import { DiscordLimits } from 'utility/discordLimits';
import { asActor } from 'utility/history';
import { logger } from 'utility/logger';
import { describeStatusHistory } from 'utility/statusHistory';

/**
 * The bot's API for its dashboard, on API_PORT (8081 by default) and only with an API_SECRET, which the dashboard has to send. It says who's
 * asking, as it's where they logged in with Discord, and the bot checks what they may do. Not meant to be reachable from outside.
 */

const MAX_BODY = 256 * 1024;
/** What an uploaded picture can have at most. */
const MAX_UPLOAD = DiscordLimits.uploadSize;
/** The most servers asked about at once, which is as many as someone can be on. */
const MAX_SERVERS = 200;

const hash = (text: string) => createHash('sha256').update(text).digest();
/** Compared as hashes, so how long it takes says nothing about the secret. */
const isSecret = (header: string | null, secret: string) => timingSafeEqual(hash(header ?? ''), hash(`Bearer ${secret}`));

/** What the dashboard sent, as data. */
async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new ApiError('invalid');
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError('invalid');
  }
}

async function answer(request: Request, client: Client<true>): Promise<unknown> {
  const { pathname, searchParams } = new URL(request.url);
  if (request.method === 'GET' && pathname === '/bot') return describeBot(client);
  if (request.method === 'GET' && pathname === '/status') return describeStatus(client);
  if (request.method === 'GET' && pathname === '/status/history') return describeStatusHistory();
  if (request.method === 'GET' && pathname === '/status/insights') return getPublicInsights(searchParams.get('range'));
  if (request.method === 'GET' && pathname === '/status/home') return describeHome(client);

  const [root, guildId, page, action, step, ...rest] = pathname.slice(1).split('/');
  if (request.method === 'GET' && root === 'leaderboards' && action === undefined) {
    // Everyone may look, logged in or not
    const sender = request.headers.get('X-User-Id');
    const viewerId = sender === null ? null : asSnowflake(sender);
    const shown = searchParams.get('page');
    const board = searchParams.get('board');
    if (page === undefined && guildId === 'counting') return getGlobalLeaderboard(client, { board, page: shown }, viewerId);
    if (page === undefined && guildId === 'servers') return searchPublicServers(client, searchParams.get('search') ?? '');
    if (page === undefined && guildId === 'leveling') return getGlobalLeveling(client, { board, period: searchParams.get('period'), page: shown }, viewerId);
    if (page === 'leveling') return getPublicLeaderboard(client, await guildIdOf(guildId ?? ''), { period: searchParams.get('period'), page: shown }, viewerId);
    if (page === 'counting') return getPublicCounting(client, await guildIdOf(guildId ?? ''), shown, viewerId);
    throw new ApiError('notFound');
  }

  const userId = asSnowflake(request.headers.get('X-User-Id'));
  if (root === 'admin') {
    if (request.method === 'GET' && guildId === 'usage' && page === undefined) return getAdminUsage(client, userId, searchParams.get('range'));
    if (guildId === 'blacklist') {
      if (step !== undefined) throw new ApiError('notFound');
      switch ([request.method, page && ':id', action].filter(Boolean).join(' ')) {
        case 'GET':
          return getBlacklistPage(client, userId, searchParams);
        case 'POST':
          return createBlacklistEntryHere(client, userId, await readBody(request));
        case 'GET :id':
          return getBlacklistEntryPage(client, userId, page!);
        case 'PUT :id':
          return saveBlacklistReason(client, userId, page!, await readBody(request));
        case 'PUT :id end':
          return saveBlacklistEnd(client, userId, page!, await readBody(request));
        case 'POST :id lift':
          return liftBlacklistEntry(client, userId, page!, await readBody(request));
        case 'POST :id deny':
          return denyAppeal(client, userId, page!, await readBody(request));
        case 'DELETE :id':
          return removeBlacklistEntry(client, userId, page!);
        default:
          throw new ApiError('notFound');
      }
    }
    if (guildId === 'feedback') {
      if (step !== undefined) throw new ApiError('notFound');
      switch ([request.method, page && ':id', action].filter(Boolean).join(' ')) {
        case 'GET':
          return getFeedbackPage(client, userId, searchParams);
        case 'GET :id':
          return getFeedbackItem(client, userId, page!);
        case 'POST :id':
          return answerFeedbackItem(client, userId, page!, await readBody(request));
        case 'POST :id read':
          return markFeedbackRead(client, userId, page!);
        case 'DELETE :id':
          return removeFeedbackItem(client, userId, page!);
        default:
          throw new ApiError('notFound');
      }
    }
    if (request.method !== 'GET' || guildId !== 'servers' || step !== undefined) throw new ApiError('notFound');
    if (page === undefined) return listAllServers(client, userId);
    if (action === 'members') return listAnyMembers(client, userId, asSnowflake(page), searchParams);
    if (action === 'insights') return getAnyInsights(client, userId, asSnowflake(page), searchParams.get('range'));
    if (action !== undefined) throw new ApiError('notFound');
    return describeAnyServer(client, userId, asSnowflake(page));
  }
  if (root === 'me') return answerMe(request, client, userId, pathname.slice(1).split('/').slice(1), searchParams);
  if (root !== 'servers' || rest.length > 0) throw new ApiError('notFound');

  if (guildId === undefined) {
    if (request.method !== 'GET') throw new ApiError('notFound');
    return listServers(client, userId, (searchParams.get('ids')?.split(',') ?? []).filter(Boolean).slice(0, MAX_SERVERS));
  }

  if (isBlacklistedUser(userId)) throw new ApiError('blacklisted');

  // Drawing a card is asked for many times while it's designed, and only shows them themselves
  const isCardDrawing = request.method === 'POST' && page === 'cards' && action === undefined;
  // How far a role change is gets asked every few seconds while it runs, and only shows numbers
  const isRoleProgress = request.method === 'GET' && page === 'role-tools' && action === 'job';
  const access = await (isCardDrawing || isRoleProgress ? requireRecentAccess : requireAccess)(client, asSnowflake(guildId), userId);
  const body = () => readBody(request);
  // What's changed is noted as theirs in the server's history
  return asActor({ userId, source: 'dashboard' }, () =>
    withHistory(access, request.method, page, action, step, async () => {
      // One of several things a page has, like a role menu, has its ID where others have what's done
      if (page === 'role-menus' && action) {
        switch ([request.method, step].filter(Boolean).join(' ')) {
          case 'GET':
            return getRoleMenuPage(access, action);
          case 'PUT':
            return saveRoleMenuPage(access, action, await body());
          case 'DELETE':
            return removeRoleMenu(access, action);
          case 'POST post':
            return postRoleMenuAgain(access, action);
          case 'POST move':
            return moveRoleMenuTo(access, action, await body());
          default:
            throw new ApiError('notFound');
        }
      }

      if (page === 'giveaways' && action) {
        switch ([request.method, step].filter(Boolean).join(' ')) {
          case 'GET':
            return getGiveawayPage(access, action);
          case 'PUT':
            return saveGiveawayPage(access, action, await body());
          case 'DELETE':
            return removeGiveaway(access, action);
          case 'POST start':
            return startGiveawayHere(access, action);
          case 'POST end':
            return endGiveawayHere(access, action);
          case 'POST cancel':
            return cancelGiveawayHere(access, action);
          case 'POST reroll':
            return rerollGiveawayHere(access, action);
          default:
            throw new ApiError('notFound');
        }
      }

      if (page === 'cases' && action) {
        switch ([request.method, step].filter(Boolean).join(' ')) {
          case 'GET':
            return getCasePage(access, action);
          case 'PUT':
            return saveCaseReason(access, action, await body());
          case 'DELETE':
            return removeCase(access, action);
          case 'PUT end':
            return saveCaseEnd(access, action, await body());
          case 'POST lift':
            return liftCaseHere(access, action, await body());
          default:
            throw new ApiError('notFound');
        }
      }

      if (page === 'suggestions' && action && !step) {
        switch (request.method) {
          case 'GET':
            return getSuggestionPage(access, action);
          case 'PUT':
            return saveSuggestionStatus(access, action, await body());
          case 'DELETE':
            return removeSuggestionHere(access, action, searchParams.get('post'));
          default:
            throw new ApiError('notFound');
        }
      }

      if (page === 'tickets' && action) {
        switch ([request.method, step].filter(Boolean).join(' ')) {
          case 'GET':
            return getTicketPanelPage(access, action);
          case 'PUT':
            return saveTicketPanelPage(access, action, await body());
          case 'DELETE':
            return removeTicketPanel(access, action);
          case 'POST post':
            return postTicketPanelAgain(access, action);
          case 'POST types':
            return createTicketTypeHere(access, action, await body());
          default:
            throw new ApiError('notFound');
        }
      }

      if (page === 'ticket-types' && action && !step) {
        switch (request.method) {
          case 'GET':
            return getTicketTypePage(access, action);
          case 'PUT':
            return saveTicketTypePage(access, action, await body());
          case 'DELETE':
            return removeTicketType(access, action);
          default:
            throw new ApiError('notFound');
        }
      }

      if (page === 'messages' && action) {
        switch ([request.method, step].filter(Boolean).join(' ')) {
          case 'GET':
            return getCustomMessagePage(access, action);
          case 'PUT':
            return saveCustomMessagePage(access, action, await body());
          case 'DELETE':
            return removeCustomMessageHere(access, action, searchParams.get('post'));
          case 'POST post':
            return postCustomMessageHere(access, action);
          case 'POST discard':
            return discardCustomMessageChanges(access, action);
          default:
            throw new ApiError('notFound');
        }
      }
      if (page === 'social-alerts' && action && !step) {
        switch (request.method) {
          case 'GET':
            return getSocialAlertPage(access, action);
          case 'PUT':
            return saveSocialAlertPage(access, action, await body());
          case 'DELETE':
            return removeSocialAlert(access, action);
          default:
            throw new ApiError('notFound');
        }
      }
      if (page === 'leveling-activity' && action && !step && request.method === 'GET') return getMemberActivity(access, action, searchParams);
      if (page === 'leveling-rounds' && action && !step) {
        switch (request.method) {
          case 'GET':
            return getRoundPage(access, action);
          case 'PUT':
            return saveRoundPage(access, action, await body());
          case 'DELETE':
            return removeRound(access, action);
          default:
            throw new ApiError('notFound');
        }
      }
      if (page === 'tags' && action && !step) {
        switch (request.method) {
          case 'GET':
            return getTagPage(access, action);
          case 'PUT':
            return saveTagPage(access, action, await body());
          case 'DELETE':
            return removeTag(access, action);
          default:
            throw new ApiError('notFound');
        }
      }
      if (page === 'pictures' && action && !step && request.method === 'GET') return showPicture(access, action);

      if (page === 'commands' && action && !step && request.method === 'POST') return noteCommandPermissions(access, action, await body());

      if (page === 'features' && action && !step) {
        if (request.method !== 'PUT') throw new ApiError('notFound');
        return switchFeature(access, action, await body());
      }

      switch ([request.method, page, action, step].filter(Boolean).join(' ')) {
        case 'GET':
          return describeServer(access);
        case 'GET features':
          return getFeatureStates(access.guild.id);
        case 'GET overview':
          return getOverview(access);
        case 'GET logs':
          return getLogSettings(access);
        case 'PUT logs':
          return saveLogSettings(access, await body());
        case 'GET bot-look':
          return getBotLookPage(access);
        case 'PUT bot-look':
          return saveBotLookPage(access, await body());
        case 'GET starboard':
          return getStarboardSettings(access);
        case 'PUT starboard':
          return saveStarboardSettings(access, await body());
        case 'GET modmail':
          return getModmailSettings(access);
        case 'PUT modmail':
          return saveModmailSettings(access, await body());
        case 'GET suggestions':
          return getSuggestionSettings(access);
        case 'PUT suggestions':
          return saveSuggestionSettings(access, await body());
        case 'GET history':
          return getHistory(access, searchParams.get('area'), searchParams.get('user'), searchParams.get('page'));
        case 'GET commands':
          return getCommandPermissions(access);
        case 'GET member-search':
          return searchMembers(access, searchParams.get('search'));
        case 'GET cases':
          return getCaseList(access, searchParams.get('type'), searchParams.get('search'), searchParams.get('page'));
        case 'GET insights':
          return getInsights(access, searchParams.get('range'));
        case 'GET suggestion-list':
          return getSuggestionList(access, searchParams.get('status'), searchParams.get('page'));
        case 'DELETE suggestion-list':
          return removeSuggestionsHere(access, searchParams.get('status'), searchParams.get('post'));
        case 'GET birthdays':
          return getBirthdays(access);
        case 'PUT birthdays':
          return saveBirthdays(access, await body());
        case 'GET sticky-messages':
          return getStickies(access);
        case 'PUT sticky-messages':
          return saveStickies(access, await body());
        case 'GET stats-channels':
          return getStats(access);
        case 'PUT stats-channels':
          return saveStats(access, await body());
        case 'GET social-alerts':
          return getSocialAlertList(access);
        case 'POST social-alerts':
          return createSocialAlertHere(access, await body());
        case 'GET temporary-voice':
          return getTempVoice(access);
        case 'PUT temporary-voice':
          return saveTempVoice(access, await body());
        case 'GET counting':
          return getCountingSettings(access);
        case 'PUT counting':
          return saveCountingSettings(access, await body());
        case 'GET leveling':
          return getLeveling(access);
        case 'PUT leveling':
          return saveLeveling(access, await body());
        case 'PUT leaderboard-address':
          return saveLeaderboardAddress(access, await body());
        case 'GET leveling-activity':
          return getActivity(access, searchParams);
        case 'GET leveling-messages':
          return getLevelingMessages(access);
        case 'PUT leveling-messages':
          return saveLevelingMessagesHere(access, await body());
        case 'GET leveling-rounds':
          return getRoundList(access);
        case 'POST leveling-rounds':
          return createRoundHere(access, await body());
        case 'GET tags':
          return getTagList(access);
        case 'POST tags':
          return createTagHere(access, await body());
        case 'GET messages':
          return getCustomMessageList(access);
        case 'POST messages':
          return createCustomMessageHere(access, await body());
        case 'POST pictures':
          return uploadPicture(access, searchParams.get('name'), new Uint8Array(await request.arrayBuffer()));
        case 'GET giveaways':
          return getGiveawayList(access);
        case 'PUT giveaways':
          return saveGiveawaysSwitch(access, await body());
        case 'POST giveaways':
          return createGiveawayHere(access, await body());
        case 'GET role-menus':
          return getRoleMenuList(access);
        case 'PUT role-menus':
          return saveRoleMenusSwitch(access, await body());
        case 'POST role-menus':
          return createRoleMenuHere(access, await body());
        case 'GET role-tools':
          return getRoleTools(access);
        case 'POST role-tools':
          return startRoleChange(access, await body());
        case 'GET role-tools job':
          return getRoleJob(access);
        case 'POST role-tools count':
          return countRoleChange(access, await body());
        case 'POST role-tools cancel':
          return cancelRoleJob(access, await body());
        case 'POST role-tools random':
          return pickRandomMembers(access, await body());
        case 'GET tickets':
          return getTicketPanelList(access);
        case 'PUT tickets':
          return saveTicketsSwitch(access, await body());
        case 'POST tickets':
          return createTicketPanelHere(access, await body());
        case 'GET welcome':
          return getWelcome(access);
        case 'PUT welcome':
          return saveWelcome(access, await body());
        case 'POST welcome test':
          return testWelcome(access, await body());
        case 'POST cards':
          return drawCard(access, await body());
        default:
          throw new ApiError('notFound');
      }
    }),
  );
}

/** What's about whoever asks and not tied to a server, under /me. Changes answer with everything, as the page shows it all again. */
async function answerMe(request: Request, client: Client<true>, userId: string, path: string[], searchParams: URLSearchParams): Promise<unknown> {
  const [page, id, ...rest] = path;
  if (rest.length > 0) throw new ApiError('notFound');
  // Everyone may see, download and delete what's stored about them, and appeal
  const isAllowed = request.method === 'GET' || page === 'blacklist' || (request.method === 'DELETE' && page === undefined);
  if (!isAllowed && isBlacklistedUser(userId)) throw new ApiError('blacklisted');
  // The servers they're on, or manage for appeals, as the dashboard knows them from their login
  const serverIds = (searchParams.get('servers')?.split(',') ?? []).filter(Boolean).slice(0, MAX_SERVERS);
  const body = () => readBody(request);
  const after = async (change: Promise<unknown>) => {
    await change;
    return getMe(client, userId, serverIds);
  };
  switch ([request.method, page, id && ':id'].filter(Boolean).join(' ')) {
    case 'GET':
      return getMe(client, userId, serverIds);
    case 'DELETE':
      await deleteMyData(client, userId);
      return null;
    case 'GET data':
      return downloadMyData(userId);
    case 'GET blacklist':
      return getMyBlacklist(userId, serverIds);
    case 'POST blacklist':
      return sendMyAppeal(client, userId, serverIds, await body());
    case 'GET feedback':
      return getMyFeedback(userId);
    case 'POST feedback':
      return sendMyFeedback(client, userId, await body(), searchParams.get('locale'));
    case 'GET feedback :id':
      return getMyFeedbackItem(userId, id!);
    case 'POST feedback :id':
      return replyToMyFeedback(client, userId, id!, await body());
    case 'DELETE feedback :id':
      return removeMyFeedback(userId, id!);
    case 'PUT timezone':
      return after(saveReminderTimezone(userId, await body()));
    case 'POST reminders':
      return after(createMyReminder(userId, await body(), searchParams.get('locale')));
    case 'PUT reminders :id':
      return after(saveMyReminder(userId, id!, await body()));
    case 'DELETE reminders :id':
      return after(removeMyReminder(userId, id!));
    case 'PUT birthday':
      return after(saveMyBirthday(userId, await body()));
    case 'DELETE birthday':
      return after(removeMyBirthday(userId));
    case 'PUT friend-codes':
      return after(saveMyFriendCodes(userId, await body()));
    case 'PUT afk':
      return after(saveMyAfk(userId, await body()));
    case 'DELETE afk':
      return after(endMyAfk(userId));
    case 'PUT website':
      return after(saveMyWebsite(userId, await body()));
    default:
      throw new ApiError('notFound');
  }
}

/** Answer a request of the dashboard. */
export async function handleApiRequest(request: Request, client: Client, secret: string): Promise<Response> {
  try {
    if (!isSecret(request.headers.get('Authorization'), secret)) throw new ApiError('unauthorized');
    if (!client.isReady()) throw new ApiError('unavailable');
    const answered = await answer(request, client);
    // A picture, which is the only thing that isn't data
    if (answered instanceof Response) return answered;
    return Response.json(answered, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof ApiError) return error.toResponse();
    logger.error(error, t('system.api.failed', { method: request.method, path: new URL(request.url).pathname }));
    return new ApiError('failed').toResponse();
  }
}

export function serveApi(client: Client) {
  const secret = process.env.API_SECRET;
  if (!secret) return;
  const port = Number(process.env.API_PORT ?? 8081);
  Bun.serve({ port, maxRequestBodySize: MAX_UPLOAD, fetch: (request) => handleApiRequest(request, client, secret) });
  logger.info(t('system.api.serving', { port }));
}
