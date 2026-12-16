import { createHash, timingSafeEqual } from 'node:crypto';

import type { Client } from 'discord.js';
import { t } from 'i18next';

import { requireAccess } from 'api/access';
import { asSnowflake } from 'api/content';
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
import { getGlobalLeveling } from 'api/levelingLeaderboard';
import { getLeveling, saveLeveling } from 'api/leveling';
import { getLevelingMessages, saveLevelingMessagesHere } from 'api/levelingMessages';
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
import { describeBot, describeServer, describeStatus, listServers } from 'api/servers';
import { getStarboardSettings, saveStarboardSettings } from 'api/starboard';
import { getSuggestionSettings, saveSuggestionSettings } from 'api/suggestions';
import { getStickies, saveStickies } from 'api/sticky';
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

import { DiscordLimits } from 'utility/discordLimits';
import { logger } from 'utility/logger';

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

async function answer(request: Request, client: Client<true>): Promise<unknown> {
  const { pathname, searchParams } = new URL(request.url);
  if (request.method === 'GET' && pathname === '/bot') return describeBot(client);
  if (request.method === 'GET' && pathname === '/status') return describeStatus(client);

  const [root, guildId, page, action, step, ...rest] = pathname.slice(1).split('/');
  if (request.method === 'GET' && root === 'leaderboards' && action === undefined) {
    // Everyone may look, logged in or not
    const sender = request.headers.get('X-User-Id');
    const viewerId = sender === null ? null : asSnowflake(sender);
    const shown = searchParams.get('page');
    const board = searchParams.get('board');
    if (page === undefined && guildId === 'counting') return getGlobalLeaderboard(client, { board, page: shown }, viewerId);
    if (page === undefined && guildId === 'leveling') return getGlobalLeveling(client, { board, period: searchParams.get('period'), page: shown }, viewerId);
    if (page === 'leveling') return getPublicLeaderboard(client, asSnowflake(guildId), { period: searchParams.get('period'), page: shown }, viewerId);
    if (page === 'counting') return getPublicCounting(client, asSnowflake(guildId), shown, viewerId);
    throw new ApiError('notFound');
  }

  const userId = asSnowflake(request.headers.get('X-User-Id'));
  if (root !== 'servers' || rest.length > 0) throw new ApiError('notFound');

  if (guildId === undefined) {
    if (request.method !== 'GET') throw new ApiError('notFound');
    return listServers(client, (searchParams.get('ids')?.split(',') ?? []).filter(Boolean).slice(0, MAX_SERVERS));
  }

  const access = await requireAccess(client, asSnowflake(guildId), userId);
  const body = async (): Promise<unknown> => {
    const text = await request.text();
    if (text.length > MAX_BODY) throw new ApiError('invalid');
    try {
      return JSON.parse(text);
    } catch {
      throw new ApiError('invalid');
    }
  };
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
  if (page === 'pictures' && action && !step && request.method === 'GET') return showPicture(access, action);

  if (page === 'features' && action && !step) {
    if (request.method !== 'PUT') throw new ApiError('notFound');
    return switchFeature(access, action, await body());
  }

  switch ([request.method, page, action, step].filter(Boolean).join(' ')) {
    case 'GET':
      return describeServer(access);
    case 'GET features':
      return getFeatureStates(access.guild.id);
    case 'GET logs':
      return getLogSettings(access);
    case 'PUT logs':
      return saveLogSettings(access, await body());
    case 'GET starboard':
      return getStarboardSettings(access);
    case 'PUT starboard':
      return saveStarboardSettings(access, await body());
    case 'GET suggestions':
      return getSuggestionSettings(access);
    case 'PUT suggestions':
      return saveSuggestionSettings(access, await body());
    case 'GET birthdays':
      return getBirthdays(access);
    case 'PUT birthdays':
      return saveBirthdays(access, await body());
    case 'GET sticky-messages':
      return getStickies(access);
    case 'PUT sticky-messages':
      return saveStickies(access, await body());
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
    case 'GET leveling-messages':
      return getLevelingMessages(access);
    case 'PUT leveling-messages':
      return saveLevelingMessagesHere(access, await body());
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
