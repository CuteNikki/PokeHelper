import 'server-only';

import type {
  ActivityAnswer,
  AdminFeedbackAnswer,
  AdminFeedbackItemAnswer,
  AdminMembersAnswer,
  AdminMemberSort,
  AdminServerAnswer,
  AdminServersAnswer,
  AdminUsageAnswer,
  ApiErrorAnswer,
  ApiErrorCode,
  BirthdaysAnswer,
  BirthdaysSaveInput,
  BlacklistAnswer,
  BlacklistEndInput,
  BlacklistEntryAnswer,
  BlacklistInput,
  BlacklistLiftInput,
  BlacklistReasonInput,
  BlacklistState,
  BotAnswer,
  BotLookAnswer,
  BotLookSaveInput,
  CardDrawAnswer,
  CardDrawInput,
  CaseAnswer,
  CaseEndInput,
  CaseLiftAnswer,
  CaseLiftInput,
  CaseListAnswer,
  CaseReasonInput,
  CaseType,
  CommandOverwrite,
  CommandsAnswer,
  CountingAnswer,
  CountingSaveInput,
  CustomMessageAnswer,
  CustomMessageCreateAnswer,
  CustomMessageCreateInput,
  CustomMessagesAnswer,
  CustomMessageSaveInput,
  FeatureCardName,
  FeatureInput,
  FeedbackAnswerInput,
  FeedbackKind,
  FeedbackState,
  FeaturesAnswer,
  GiveawayAnswer,
  GiveawayCreateAnswer,
  GiveawayCreateInput,
  GiveawaysAnswer,
  GiveawaySaveInput,
  GiveawaysSettings,
  GlobalLeaderboardAnswer,
  GlobalLevelingAnswer,
  HistoryAnswer,
  HomeAnswer,
  InsightsAnswer,
  InsightsRange,
  LeaderboardAddressAnswer,
  LeaderboardAddressInput,
  LevelingAnswer,
  LevelingMessagesAnswer,
  LevelingMessagesSaveInput,
  LevelingSaveInput,
  LogsAnswer,
  LogsSaveInput,
  MeAnswer,
  MemberActivityAnswer,
  MemberSearchAnswer,
  ModmailAnswer,
  ModmailSaveInput,
  MyAppealInput,
  MyBirthday,
  MyBlacklistAnswer,
  MyFeedbackAnswer,
  MyFeedbackInput,
  MyFeedbackItemAnswer,
  MyFeedbackReplyInput,
  MyReminderInput,
  OverviewAnswer,
  PublicCountingAnswer,
  PublicInsightsAnswer,
  PublicLeaderboardAnswer,
  PublicServersAnswer,
  RoleCancelInput,
  RoleChangeInput,
  RoleCountAnswer,
  RoleJobAnswer,
  RoleMenuAnswer,
  RoleMenuCreateAnswer,
  RoleMenuCreateInput,
  RoleMenuMoveInput,
  RoleMenusAnswer,
  RoleMenuSaveInput,
  RoleMenusSettings,
  RolePickAnswer,
  RolePickInput,
  RoleToolsAnswer,
  RoundAnswer,
  RoundCreateAnswer,
  RoundCreateInput,
  RoundsAnswer,
  RoundSaveInput,
  ServerAnswer,
  ServersAnswer,
  SocialAlertAnswer,
  SocialAlertCreateAnswer,
  SocialAlertCreateInput,
  SocialAlertsAnswer,
  SocialAlertSaveInput,
  StarboardAnswer,
  StarboardSaveInput,
  StatsAnswer,
  StatsSaveInput,
  StatusAnswer,
  StatusHistoryAnswer,
  StickyAnswer,
  StickySaveInput,
  SuggestionAnswer,
  SuggestionListAnswer,
  SuggestionsAnswer,
  SuggestionsDeletedAnswer,
  SuggestionsSaveInput,
  SuggestionStatus,
  SuggestionStatusInput,
  TagAnswer,
  TagCreateAnswer,
  TagCreateInput,
  TagsAnswer,
  TagSaveInput,
  TempVoiceAnswer,
  TempVoiceSaveInput,
  TicketCreateAnswer,
  TicketPanelAnswer,
  TicketPanelCreateInput,
  TicketPanelSaveInput,
  TicketsAnswer,
  TicketsSettings,
  TicketTypeAnswer,
  TicketTypeCreateInput,
  TicketTypeSaveInput,
  UploadedPicture,
  WelcomeAnswer,
  WelcomeSaveInput,
  WelcomeTestAnswer,
  WelcomeTestInput,
} from 'bot/api';

import { env } from '@/lib/env';

/** The bot's API. It's told who asks, and checks what they may do by itself. */

const TIMEOUT = 10_000;
const THEME_TIMEOUT = 2000;

export class BotError extends Error {
  constructor(readonly code: ApiErrorCode) {
    super(`The bot answered with ${code}`);
  }
}

/** Ask for something as it's answered, which is all right then. */
async function request(userId: string | null, path: string, method: string, body?: BodyInit, timeout = TIMEOUT): Promise<Response> {
  const response = await fetch(`${env.botApiUrl}${path}`, {
    method,
    headers: { Authorization: `Bearer ${env.botApiSecret}`, ...(userId && { 'X-User-Id': userId }) },
    body,
    cache: 'no-store',
    signal: AbortSignal.timeout(timeout),
  }).catch(() => {
    // It's restarting or offline
    throw new BotError('unavailable');
  });
  if (response.ok) return response;
  const answer = (await response.json().catch(() => null)) as ApiErrorAnswer | null;
  throw new BotError(answer?.error ?? 'failed');
}

const ask = async <T>(userId: string | null, path: string, method = 'GET', body?: unknown): Promise<T> =>
  (await request(userId, path, method, body === undefined ? undefined : JSON.stringify(body))).json();

const serverPath = (serverId: string) => `/servers/${encodeURIComponent(serverId)}`;
const leaderboardsPath = (serverId: string) => `/leaderboards/${encodeURIComponent(serverId)}`;

export const fetchBot = () => ask<BotAnswer>(null, '/bot');
export const fetchStatus = () => ask<StatusAnswer>(null, '/status');
/** How much the bot was used on every server together, for everyone. */
export const fetchPublicInsights = (range: InsightsRange) => ask<PublicInsightsAnswer>(null, `/status/insights?${new URLSearchParams({ range })}`);
/** Short, so the home page doesn't wait long for its numbers while the bot is offline. */
const HOME_TIMEOUT = 2000;
/** The home page's numbers and public servers, or null while the bot doesn't answer, when the page goes without them. */
export const fetchHome = () =>
  request(null, '/status/home', 'GET', undefined, HOME_TIMEOUT)
    .then((response) => response.json() as Promise<HomeAnswer>)
    .catch(() => null);
let lastHistory: StatusHistoryAnswer | null = null;
/** The bot's uptime and ping history, or else the last one it gave, as the status page is looked at most when the bot is offline. */
export async function fetchStatusHistory() {
  lastHistory = await ask<StatusHistoryAnswer>(null, '/status/history').catch(() => lastHistory);
  return lastHistory;
}
/** The theme the bot wears, which every page waits for the first time, so not for long when the bot is restarting. */
export const fetchTheme = async () => ((await (await request(null, '/status', 'GET', undefined, THEME_TIMEOUT)).json()) as StatusAnswer).theme;
/** For everyone, whoever is logged in or nobody. */
export function fetchLeaderboard(serverId: string, { period, page }: { period: string | null; page: string | null }, userId: string | null) {
  const query = new URLSearchParams({ ...(period && { period }), ...(page && { page }) });
  return ask<PublicLeaderboardAnswer>(userId, `${leaderboardsPath(serverId)}/leveling?${query}`);
}
export const fetchCounting = (serverId: string, page: string | null, userId: string | null) =>
  ask<PublicCountingAnswer>(userId, `${leaderboardsPath(serverId)}/counting?${new URLSearchParams(page ? { page } : {})}`);
/** Counting across all servers that are on the website. */
export function fetchGlobalLeaderboard({ board, page }: { board: string | null; page: string | null }, userId: string | null) {
  const query = new URLSearchParams({ ...(board && { board }), ...(page && { page }) });
  return ask<GlobalLeaderboardAnswer>(userId, `/leaderboards/counting?${query}`);
}
/** XP across all servers that are on the website. */
export function fetchGlobalLeveling({ board, period, page }: { board: string | null; period: string | null; page: string | null }, userId: string | null) {
  const query = new URLSearchParams({ ...(board && { board }), ...(period && { period }), ...(page && { page }) });
  return ask<GlobalLevelingAnswer>(userId, `/leaderboards/leveling?${query}`);
}
/** The servers with a leaderboard on the website, by name. */
export const fetchPublicServers = (search: string) => ask<PublicServersAnswer>(null, `/leaderboards/servers?${new URLSearchParams({ search })}`);
/** Every server the bot is on, which only its developers get. */
export const fetchAdminServers = (userId: string) => ask<AdminServersAnswer>(userId, '/admin/servers');
export const fetchAdminUsage = (userId: string, range: InsightsRange) => ask<AdminUsageAnswer>(userId, `/admin/usage?range=${range}`);
export interface BlacklistQuery {
  state: BlacklistState | null;
  search: string;
  page: number;
}
/** A page of the blacklist's entries, counted from 1. */
export const fetchBlacklist = (userId: string, { state, search, page }: BlacklistQuery) =>
  ask<BlacklistAnswer>(userId, `/admin/blacklist?${new URLSearchParams({ ...(state && { state }), ...(search && { search }), page: String(page) })}`);
const blacklistPath = (entryId: string) => `/admin/blacklist/${encodeURIComponent(entryId)}`;
export const fetchBlacklistEntry = (userId: string, entryId: string) => ask<BlacklistEntryAnswer>(userId, blacklistPath(entryId));
export const postBlacklistEntry = (userId: string, input: BlacklistInput) => ask<BlacklistEntryAnswer>(userId, '/admin/blacklist', 'POST', input);
export const putBlacklistReason = (userId: string, entryId: string, input: BlacklistReasonInput) =>
  ask<BlacklistEntryAnswer>(userId, blacklistPath(entryId), 'PUT', input);
export const putBlacklistEnd = (userId: string, entryId: string, input: BlacklistEndInput) =>
  ask<BlacklistEntryAnswer>(userId, `${blacklistPath(entryId)}/end`, 'PUT', input);
export const postBlacklistLift = (userId: string, entryId: string, input: BlacklistLiftInput) =>
  ask<BlacklistEntryAnswer>(userId, `${blacklistPath(entryId)}/lift`, 'POST', input);
export const postAppealDenial = (userId: string, entryId: string, input: BlacklistReasonInput) =>
  ask<BlacklistEntryAnswer>(userId, `${blacklistPath(entryId)}/deny`, 'POST', input);
export const deleteBlacklistEntry = (userId: string, entryId: string) => ask<null>(userId, blacklistPath(entryId), 'DELETE');
export interface FeedbackQuery {
  kind: FeedbackKind | null;
  state: FeedbackState | null;
  search: string;
  page: number;
}
/** A page of the bug reports and feature requests, counted from 1. */
export const fetchFeedback = (userId: string, { kind, state, search, page }: FeedbackQuery) =>
  ask<AdminFeedbackAnswer>(
    userId,
    `/admin/feedback?${new URLSearchParams({ ...(kind && { kind }), ...(state && { state }), ...(search && { search }), page: String(page) })}`,
  );
const feedbackPath = (id: string) => `/admin/feedback/${encodeURIComponent(id)}`;
export const fetchFeedbackItem = (userId: string, id: string) => ask<AdminFeedbackItemAnswer>(userId, feedbackPath(id));
export const postFeedbackAnswer = (userId: string, id: string, input: FeedbackAnswerInput) =>
  ask<AdminFeedbackItemAnswer>(userId, feedbackPath(id), 'POST', input);
export const postFeedbackRead = (userId: string, id: string) => ask<AdminFeedbackItemAnswer>(userId, `${feedbackPath(id)}/read`, 'POST');
export const deleteFeedback = (userId: string, id: string) => ask<null>(userId, feedbackPath(id), 'DELETE');
export const fetchAnyInsights = (userId: string, serverId: string, range: InsightsRange) =>
  ask<InsightsAnswer>(userId, `/admin/servers/${encodeURIComponent(serverId)}/insights?range=${range}`);
export const fetchAdminServer = (userId: string, serverId: string) => ask<AdminServerAnswer>(userId, `/admin/servers/${encodeURIComponent(serverId)}`);
/** The first time, the bot loads all of a server's members, which takes a while on big servers. */
const MEMBERS_TIMEOUT = 60_000;

export interface AdminMembersQuery {
  query?: string;
  /** Roles they all have. */
  roles?: string[];
  sort?: AdminMemberSort;
  page?: number;
  size?: number;
}

/** A page of a server's members, found by name or ID and by role. */
export async function fetchAdminMembers(userId: string, serverId: string, { query, roles, sort, page, size }: AdminMembersQuery): Promise<AdminMembersAnswer> {
  const search = new URLSearchParams({
    ...(query && { query }),
    ...(roles?.length && { roles: roles.join(',') }),
    ...(sort && { sort }),
    ...(page && { page: String(page) }),
    ...(size && { size: String(size) }),
  });
  return (await request(userId, `/admin/servers/${encodeURIComponent(serverId)}/members?${search}`, 'GET', undefined, MEMBERS_TIMEOUT)).json();
}
export const fetchBotServers = (userId: string, ids: string[]) => ask<ServersAnswer>(userId, `/servers?ids=${ids.join(',')}`);
export const fetchServer = (userId: string, serverId: string) => ask<ServerAnswer>(userId, serverPath(serverId));
export const fetchFeatures = (userId: string, serverId: string) => ask<FeaturesAnswer>(userId, `${serverPath(serverId)}/features`);
export const fetchOverview = (userId: string, serverId: string) => ask<OverviewAnswer>(userId, `${serverPath(serverId)}/overview`);
export const putFeature = (userId: string, serverId: string, feature: FeatureCardName, input: FeatureInput) =>
  ask<FeaturesAnswer>(userId, `${serverPath(serverId)}/features/${feature}`, 'PUT', input);
export const fetchLogs = (userId: string, serverId: string) => ask<LogsAnswer>(userId, `${serverPath(serverId)}/logs`);
export const putLogs = (userId: string, serverId: string, input: LogsSaveInput) => ask<LogsAnswer>(userId, `${serverPath(serverId)}/logs`, 'PUT', input);
export const fetchBotLook = (userId: string, serverId: string) => ask<BotLookAnswer>(userId, `${serverPath(serverId)}/bot-look`);
export const putBotLook = (userId: string, serverId: string, input: BotLookSaveInput) =>
  ask<BotLookAnswer>(userId, `${serverPath(serverId)}/bot-look`, 'PUT', input);
export const fetchStarboard = (userId: string, serverId: string) => ask<StarboardAnswer>(userId, `${serverPath(serverId)}/starboard`);
export const putStarboard = (userId: string, serverId: string, input: StarboardSaveInput) =>
  ask<StarboardAnswer>(userId, `${serverPath(serverId)}/starboard`, 'PUT', input);
export const fetchModmail = (userId: string, serverId: string) => ask<ModmailAnswer>(userId, `${serverPath(serverId)}/modmail`);
export const putModmail = (userId: string, serverId: string, input: ModmailSaveInput) =>
  ask<ModmailAnswer>(userId, `${serverPath(serverId)}/modmail`, 'PUT', input);
export const fetchSuggestions = (userId: string, serverId: string) => ask<SuggestionsAnswer>(userId, `${serverPath(serverId)}/suggestions`);
export const putSuggestions = (userId: string, serverId: string, input: SuggestionsSaveInput) =>
  ask<SuggestionsAnswer>(userId, `${serverPath(serverId)}/suggestions`, 'PUT', input);

/** A page of a server's cases, counted from 1, of one type or all, about a member found by ID or name, or everyone. */
export interface HistoryQuery {
  area: string | null;
  user: string | null;
  page: number;
}
export const fetchHistory = (userId: string, serverId: string, { area, user, page }: HistoryQuery) =>
  ask<HistoryAnswer>(userId, `${serverPath(serverId)}/history?${new URLSearchParams({ ...(area && { area }), ...(user && { user }), page: String(page) })}`);
export const postCommandHistory = (userId: string, serverId: string, commandId: string, before: CommandOverwrite[], after: CommandOverwrite[]) =>
  ask<null>(userId, `${serverPath(serverId)}/commands/${encodeURIComponent(commandId)}`, 'POST', { before, after });
export const fetchCommands = (userId: string, serverId: string) => ask<CommandsAnswer>(userId, `${serverPath(serverId)}/commands`);
export const searchMembers = (userId: string, serverId: string, search: string) =>
  ask<MemberSearchAnswer>(userId, `${serverPath(serverId)}/member-search?${new URLSearchParams({ search })}`);

export interface CaseListQuery {
  type: CaseType | null;
  search: string;
  page: number;
}
export const fetchCaseList = (userId: string, serverId: string, { type, search, page }: CaseListQuery) =>
  ask<CaseListAnswer>(userId, `${serverPath(serverId)}/cases?${new URLSearchParams({ ...(type && { type }), ...(search && { search }), page: String(page) })}`);
const casePath = (serverId: string, caseId: string) => `${serverPath(serverId)}/cases/${encodeURIComponent(caseId)}`;
export const fetchCase = (userId: string, serverId: string, caseId: string) => ask<CaseAnswer>(userId, casePath(serverId, caseId));
export const putCaseReason = (userId: string, serverId: string, caseId: string, input: CaseReasonInput) =>
  ask<CaseAnswer>(userId, casePath(serverId, caseId), 'PUT', input);
export const deleteCase = (userId: string, serverId: string, caseId: string) => ask<null>(userId, casePath(serverId, caseId), 'DELETE');
export const putCaseEnd = (userId: string, serverId: string, caseId: string, input: CaseEndInput) =>
  ask<CaseAnswer>(userId, `${casePath(serverId, caseId)}/end`, 'PUT', input);
export const postCaseLift = (userId: string, serverId: string, caseId: string, input: CaseLiftInput) =>
  ask<CaseLiftAnswer>(userId, `${casePath(serverId, caseId)}/lift`, 'POST', input);

/** A page of a server's suggestions, counted from 1, all of them or the ones with a status. */
export interface SuggestionListQuery {
  status: SuggestionStatus | null;
  page: number;
}
const suggestionListPath = (serverId: string, search: Record<string, string>) => `${serverPath(serverId)}/suggestion-list?${new URLSearchParams(search)}`;
export const fetchInsights = (userId: string, serverId: string, range: InsightsRange) =>
  ask<InsightsAnswer>(userId, `${serverPath(serverId)}/insights?range=${range}`);
export const fetchSuggestionList = (userId: string, serverId: string, { status, page }: SuggestionListQuery) =>
  ask<SuggestionListAnswer>(userId, suggestionListPath(serverId, { ...(status && { status }), page: String(page) }));
export const deleteSuggestionsWithStatus = (userId: string, serverId: string, status: SuggestionStatus, keepPosts: boolean) =>
  ask<SuggestionsDeletedAnswer>(userId, suggestionListPath(serverId, { status, ...(keepPosts && { post: 'keep' }) }), 'DELETE');
const suggestionPath = (serverId: string, suggestionId: string) => `${serverPath(serverId)}/suggestions/${encodeURIComponent(suggestionId)}`;
export const fetchSuggestion = (userId: string, serverId: string, suggestionId: string) =>
  ask<SuggestionAnswer>(userId, suggestionPath(serverId, suggestionId));
export const putSuggestionStatus = (userId: string, serverId: string, suggestionId: string, input: SuggestionStatusInput) =>
  ask<SuggestionAnswer>(userId, suggestionPath(serverId, suggestionId), 'PUT', input);
export const deleteSuggestion = (userId: string, serverId: string, suggestionId: string, keepPost: boolean) =>
  ask<null>(userId, `${suggestionPath(serverId, suggestionId)}${keepPost ? '?post=keep' : ''}`, 'DELETE');
export const fetchBirthdays = (userId: string, serverId: string) => ask<BirthdaysAnswer>(userId, `${serverPath(serverId)}/birthdays`);
export const putBirthdays = (userId: string, serverId: string, input: BirthdaysSaveInput) =>
  ask<BirthdaysAnswer>(userId, `${serverPath(serverId)}/birthdays`, 'PUT', input);
export const fetchStickies = (userId: string, serverId: string) => ask<StickyAnswer>(userId, `${serverPath(serverId)}/sticky-messages`);
export const putStickies = (userId: string, serverId: string, input: StickySaveInput) =>
  ask<StickyAnswer>(userId, `${serverPath(serverId)}/sticky-messages`, 'PUT', input);
export const fetchStats = (userId: string, serverId: string) => ask<StatsAnswer>(userId, `${serverPath(serverId)}/stats-channels`);
export const putStats = (userId: string, serverId: string, input: StatsSaveInput) =>
  ask<StatsAnswer>(userId, `${serverPath(serverId)}/stats-channels`, 'PUT', input);
const alertsPath = (serverId: string) => `${serverPath(serverId)}/social-alerts`;
const alertPath = (serverId: string, alertId: string) => `${alertsPath(serverId)}/${encodeURIComponent(alertId)}`;
export const fetchSocialAlerts = (userId: string, serverId: string) => ask<SocialAlertsAnswer>(userId, alertsPath(serverId));
export const createSocialAlert = (userId: string, serverId: string, input: SocialAlertCreateInput) =>
  ask<SocialAlertCreateAnswer>(userId, alertsPath(serverId), 'POST', input);
export const fetchSocialAlert = (userId: string, serverId: string, alertId: string) => ask<SocialAlertAnswer>(userId, alertPath(serverId, alertId));
export const putSocialAlert = (userId: string, serverId: string, alertId: string, input: SocialAlertSaveInput) =>
  ask<SocialAlertAnswer>(userId, alertPath(serverId, alertId), 'PUT', input);
export const deleteSocialAlert = (userId: string, serverId: string, alertId: string) => ask<null>(userId, alertPath(serverId, alertId), 'DELETE');
export const fetchTempVoice = (userId: string, serverId: string) => ask<TempVoiceAnswer>(userId, `${serverPath(serverId)}/temporary-voice`);
export const putTempVoice = (userId: string, serverId: string, input: TempVoiceSaveInput) =>
  ask<TempVoiceAnswer>(userId, `${serverPath(serverId)}/temporary-voice`, 'PUT', input);
export const fetchCountingSettings = (userId: string, serverId: string) => ask<CountingAnswer>(userId, `${serverPath(serverId)}/counting`);
export const putCountingSettings = (userId: string, serverId: string, input: CountingSaveInput) =>
  ask<CountingAnswer>(userId, `${serverPath(serverId)}/counting`, 'PUT', input);
export const putLeaderboardAddress = (userId: string, serverId: string, input: LeaderboardAddressInput) =>
  ask<LeaderboardAddressAnswer>(userId, `${serverPath(serverId)}/leaderboard-address`, 'PUT', input);
export const fetchLeveling = (userId: string, serverId: string) => ask<LevelingAnswer>(userId, `${serverPath(serverId)}/leveling`);
export const putLeveling = (userId: string, serverId: string, input: LevelingSaveInput) =>
  ask<LevelingAnswer>(userId, `${serverPath(serverId)}/leveling`, 'PUT', input);
/** What members did over a time, or someone did, for the address's search of the page. */
export const fetchActivity = (userId: string, serverId: string, query: string) =>
  ask<ActivityAnswer>(userId, `${serverPath(serverId)}/leveling-activity?${new URLSearchParams(query)}`);
export const fetchMemberActivity = (userId: string, serverId: string, memberId: string, query: string) =>
  ask<MemberActivityAnswer>(userId, `${serverPath(serverId)}/leveling-activity/${encodeURIComponent(memberId)}?${new URLSearchParams(query)}`);
export const fetchLevelingMessages = (userId: string, serverId: string) => ask<LevelingMessagesAnswer>(userId, `${serverPath(serverId)}/leveling-messages`);
export const putLevelingMessages = (userId: string, serverId: string, input: LevelingMessagesSaveInput) =>
  ask<LevelingMessagesAnswer>(userId, `${serverPath(serverId)}/leveling-messages`, 'PUT', input);
const roundsPath = (serverId: string) => `${serverPath(serverId)}/leveling-rounds`;
const roundPath = (serverId: string, roundId: string) => `${roundsPath(serverId)}/${encodeURIComponent(roundId)}`;
export const fetchRounds = (userId: string, serverId: string) => ask<RoundsAnswer>(userId, roundsPath(serverId));
export const createRound = (userId: string, serverId: string, input: RoundCreateInput) => ask<RoundCreateAnswer>(userId, roundsPath(serverId), 'POST', input);
export const fetchRound = (userId: string, serverId: string, roundId: string) => ask<RoundAnswer>(userId, roundPath(serverId, roundId));
export const putRound = (userId: string, serverId: string, roundId: string, input: RoundSaveInput) =>
  ask<RoundAnswer>(userId, roundPath(serverId, roundId), 'PUT', input);
export const deleteRound = (userId: string, serverId: string, roundId: string) => ask<null>(userId, roundPath(serverId, roundId), 'DELETE');
const customMessagesPath = (serverId: string) => `${serverPath(serverId)}/messages`;
const customMessagePath = (serverId: string, messageId: string) => `${customMessagesPath(serverId)}/${encodeURIComponent(messageId)}`;
export const fetchCustomMessages = (userId: string, serverId: string) => ask<CustomMessagesAnswer>(userId, customMessagesPath(serverId));
export const createCustomMessage = (userId: string, serverId: string, input: CustomMessageCreateInput) =>
  ask<CustomMessageCreateAnswer>(userId, customMessagesPath(serverId), 'POST', input);
export const fetchCustomMessage = (userId: string, serverId: string, messageId: string) =>
  ask<CustomMessageAnswer>(userId, customMessagePath(serverId, messageId));
export const putCustomMessage = (userId: string, serverId: string, messageId: string, input: CustomMessageSaveInput) =>
  ask<CustomMessageAnswer>(userId, customMessagePath(serverId, messageId), 'PUT', input);
export const deleteCustomMessage = (userId: string, serverId: string, messageId: string, keepPost: boolean) =>
  ask<null>(userId, `${customMessagePath(serverId, messageId)}${keepPost ? '?post=keep' : ''}`, 'DELETE');
export const postCustomMessage = (userId: string, serverId: string, messageId: string) =>
  ask<CustomMessageAnswer>(userId, `${customMessagePath(serverId, messageId)}/post`, 'POST');
export const discardCustomMessage = (userId: string, serverId: string, messageId: string) =>
  ask<CustomMessageAnswer>(userId, `${customMessagePath(serverId, messageId)}/discard`, 'POST');
const tagsPath = (serverId: string) => `${serverPath(serverId)}/tags`;
const tagPath = (serverId: string, tagId: string) => `${tagsPath(serverId)}/${encodeURIComponent(tagId)}`;
export const fetchTags = (userId: string, serverId: string) => ask<TagsAnswer>(userId, tagsPath(serverId));
export const createTag = (userId: string, serverId: string, input: TagCreateInput) => ask<TagCreateAnswer>(userId, tagsPath(serverId), 'POST', input);
export const fetchTag = (userId: string, serverId: string, tagId: string) => ask<TagAnswer>(userId, tagPath(serverId, tagId));
export const putTag = (userId: string, serverId: string, tagId: string, input: TagSaveInput) => ask<TagAnswer>(userId, tagPath(serverId, tagId), 'PUT', input);
export const deleteTag = (userId: string, serverId: string, tagId: string) => ask<null>(userId, tagPath(serverId, tagId), 'DELETE');
const picturesPath = (serverId: string) => `${serverPath(serverId)}/pictures`;
/** An uploaded picture itself, with its type. */
export const fetchPicture = (userId: string, serverId: string, pictureId: string) =>
  request(userId, `${picturesPath(serverId)}/${encodeURIComponent(pictureId)}`, 'GET');
export const postPicture = async (userId: string, serverId: string, name: string, data: ArrayBuffer): Promise<UploadedPicture> =>
  (await request(userId, `${picturesPath(serverId)}?${new URLSearchParams({ name })}`, 'POST', data)).json();
const ticketsPath = (serverId: string) => `${serverPath(serverId)}/tickets`;
const ticketPanelPath = (serverId: string, panelId: string) => `${ticketsPath(serverId)}/${encodeURIComponent(panelId)}`;
const ticketTypePath = (serverId: string, typeId: string) => `${serverPath(serverId)}/ticket-types/${encodeURIComponent(typeId)}`;
export const fetchTickets = (userId: string, serverId: string) => ask<TicketsAnswer>(userId, ticketsPath(serverId));
export const putTickets = (userId: string, serverId: string, input: TicketsSettings) => ask<TicketsAnswer>(userId, ticketsPath(serverId), 'PUT', input);
export const postTicketPanel = (userId: string, serverId: string, input: TicketPanelCreateInput) =>
  ask<TicketCreateAnswer>(userId, ticketsPath(serverId), 'POST', input);
export const fetchTicketPanel = (userId: string, serverId: string, panelId: string) => ask<TicketPanelAnswer>(userId, ticketPanelPath(serverId, panelId));
export const putTicketPanel = (userId: string, serverId: string, panelId: string, input: TicketPanelSaveInput) =>
  ask<TicketPanelAnswer>(userId, ticketPanelPath(serverId, panelId), 'PUT', input);
export const deleteTicketPanel = (userId: string, serverId: string, panelId: string) => ask<null>(userId, ticketPanelPath(serverId, panelId), 'DELETE');
export const postTicketPanelAgain = (userId: string, serverId: string, panelId: string) =>
  ask<TicketPanelAnswer>(userId, `${ticketPanelPath(serverId, panelId)}/post`, 'POST');
export const postTicketType = (userId: string, serverId: string, panelId: string, input: TicketTypeCreateInput) =>
  ask<TicketCreateAnswer>(userId, `${ticketPanelPath(serverId, panelId)}/types`, 'POST', input);
export const fetchTicketType = (userId: string, serverId: string, typeId: string) => ask<TicketTypeAnswer>(userId, ticketTypePath(serverId, typeId));
export const putTicketType = (userId: string, serverId: string, typeId: string, input: TicketTypeSaveInput) =>
  ask<TicketTypeAnswer>(userId, ticketTypePath(serverId, typeId), 'PUT', input);
export const deleteTicketType = (userId: string, serverId: string, typeId: string) => ask<null>(userId, ticketTypePath(serverId, typeId), 'DELETE');
const giveawaysPath = (serverId: string) => `${serverPath(serverId)}/giveaways`;
const giveawayPath = (serverId: string, giveawayId: string) => `${giveawaysPath(serverId)}/${encodeURIComponent(giveawayId)}`;
export const fetchGiveaways = (userId: string, serverId: string) => ask<GiveawaysAnswer>(userId, giveawaysPath(serverId));
export const putGiveaways = (userId: string, serverId: string, input: GiveawaysSettings) => ask<GiveawaysAnswer>(userId, giveawaysPath(serverId), 'PUT', input);
export const postGiveaway = (userId: string, serverId: string, input: GiveawayCreateInput) =>
  ask<GiveawayCreateAnswer>(userId, giveawaysPath(serverId), 'POST', input);
export const fetchGiveaway = (userId: string, serverId: string, giveawayId: string) => ask<GiveawayAnswer>(userId, giveawayPath(serverId, giveawayId));
export const putGiveaway = (userId: string, serverId: string, giveawayId: string, input: GiveawaySaveInput) =>
  ask<GiveawayAnswer>(userId, giveawayPath(serverId, giveawayId), 'PUT', input);
export const deleteGiveaway = (userId: string, serverId: string, giveawayId: string) => ask<null>(userId, giveawayPath(serverId, giveawayId), 'DELETE');
/** What can be done with a giveaway besides changing it. */
export type GiveawayAction = 'start' | 'end' | 'cancel' | 'reroll';
export const actOnGiveaway = (userId: string, serverId: string, giveawayId: string, action: GiveawayAction) =>
  ask<GiveawayAnswer>(userId, `${giveawayPath(serverId, giveawayId)}/${action}`, 'POST');

const roleMenusPath = (serverId: string) => `${serverPath(serverId)}/role-menus`;
const roleMenuPath = (serverId: string, menuId: string) => `${roleMenusPath(serverId)}/${encodeURIComponent(menuId)}`;
export const fetchRoleMenus = (userId: string, serverId: string) => ask<RoleMenusAnswer>(userId, roleMenusPath(serverId));
export const putRoleMenus = (userId: string, serverId: string, input: RoleMenusSettings) => ask<RoleMenusAnswer>(userId, roleMenusPath(serverId), 'PUT', input);
export const postRoleMenu = (userId: string, serverId: string, input: RoleMenuCreateInput) =>
  ask<RoleMenuCreateAnswer>(userId, roleMenusPath(serverId), 'POST', input);
export const fetchRoleMenu = (userId: string, serverId: string, menuId: string) => ask<RoleMenuAnswer>(userId, roleMenuPath(serverId, menuId));
export const putRoleMenu = (userId: string, serverId: string, menuId: string, input: RoleMenuSaveInput) =>
  ask<RoleMenuAnswer>(userId, roleMenuPath(serverId, menuId), 'PUT', input);
export const deleteRoleMenu = (userId: string, serverId: string, menuId: string) => ask<null>(userId, roleMenuPath(serverId, menuId), 'DELETE');
export const postRoleMenuAgain = (userId: string, serverId: string, menuId: string) =>
  ask<RoleMenuAnswer>(userId, `${roleMenuPath(serverId, menuId)}/post`, 'POST');
export const moveRoleMenu = (userId: string, serverId: string, menuId: string, input: RoleMenuMoveInput) =>
  ask<RoleMenuAnswer>(userId, `${roleMenuPath(serverId, menuId)}/move`, 'POST', input);
export const fetchWelcome = (userId: string, serverId: string) => ask<WelcomeAnswer>(userId, `${serverPath(serverId)}/welcome`);
export const putWelcome = (userId: string, serverId: string, input: WelcomeSaveInput) =>
  ask<WelcomeAnswer>(userId, `${serverPath(serverId)}/welcome`, 'PUT', input);
export const postWelcomeTest = (userId: string, serverId: string, input: WelcomeTestInput) =>
  ask<WelcomeTestAnswer>(userId, `${serverPath(serverId)}/welcome/test`, 'POST', input);
export const postCard = (userId: string, serverId: string, input: CardDrawInput) => ask<CardDrawAnswer>(userId, `${serverPath(serverId)}/cards`, 'POST', input);

/** What's about them and not tied to a server, with the servers they're on, to offer the ones they share with the bot. */
const mePath = (path: string, servers: string[], query: Record<string, string> = {}) =>
  `/me${path}?${new URLSearchParams({ servers: servers.join(','), ...query })}`;
export const fetchMe = (userId: string, servers: string[]) => ask<MeAnswer>(userId, mePath('', servers));
/** Their own entry and the ones of servers they manage, unlike the others here, which take every server they're on. */
export const fetchMyBlacklist = (userId: string, managed: string[]) => ask<MyBlacklistAnswer>(userId, mePath('/blacklist', managed));
export const postMyAppeal = (userId: string, managed: string[], input: MyAppealInput) =>
  ask<MyBlacklistAnswer>(userId, mePath('/blacklist', managed), 'POST', input);
const myFeedbackPath = (id: string) => `/me/feedback/${encodeURIComponent(id)}`;
export const fetchMyFeedback = (userId: string) => ask<MyFeedbackAnswer>(userId, '/me/feedback');
export const postMyFeedback = (userId: string, input: MyFeedbackInput, locale: string) =>
  ask<MyFeedbackItemAnswer>(userId, `/me/feedback?${new URLSearchParams({ locale })}`, 'POST', input);
export const fetchMyFeedbackItem = (userId: string, id: string) => ask<MyFeedbackItemAnswer>(userId, myFeedbackPath(id));
export const postMyFeedbackReply = (userId: string, id: string, input: MyFeedbackReplyInput) =>
  ask<MyFeedbackItemAnswer>(userId, myFeedbackPath(id), 'POST', input);
export const deleteMyFeedback = (userId: string, id: string) => ask<null>(userId, myFeedbackPath(id), 'DELETE');
export const putMyTimezone = (userId: string, servers: string[], timezone: string) => ask<MeAnswer>(userId, mePath('/timezone', servers), 'PUT', { timezone });
export const postMyReminder = (userId: string, servers: string[], input: MyReminderInput, locale: string) =>
  ask<MeAnswer>(userId, mePath('/reminders', servers, { locale }), 'POST', input);
export const putMyReminder = (userId: string, servers: string[], id: string, input: MyReminderInput) =>
  ask<MeAnswer>(userId, mePath(`/reminders/${encodeURIComponent(id)}`, servers), 'PUT', input);
export const deleteMyReminder = (userId: string, servers: string[], id: string) =>
  ask<MeAnswer>(userId, mePath(`/reminders/${encodeURIComponent(id)}`, servers), 'DELETE');
export const putMyBirthday = (userId: string, servers: string[], input: MyBirthday) => ask<MeAnswer>(userId, mePath('/birthday', servers), 'PUT', input);
export const deleteMyBirthday = (userId: string, servers: string[]) => ask<MeAnswer>(userId, mePath('/birthday', servers), 'DELETE');
export const putMyFriendCodes = (userId: string, servers: string[], input: MeAnswer['friendCodes']) =>
  ask<MeAnswer>(userId, mePath('/friend-codes', servers), 'PUT', input);
export const putMyAfk = (userId: string, servers: string[], reason: string | null) => ask<MeAnswer>(userId, mePath('/afk', servers), 'PUT', { reason });
export const deleteMyAfk = (userId: string, servers: string[]) => ask<MeAnswer>(userId, mePath('/afk', servers), 'DELETE');
export const putMyWebsite = (userId: string, servers: string[], hidden: boolean) => ask<MeAnswer>(userId, mePath('/website', servers), 'PUT', { hidden });
/** Everything stored about them, as it's downloaded. */
export const fetchMyData = (userId: string) => request(userId, '/me/data', 'GET');
export const deleteMyData = (userId: string) => ask<null>(userId, '/me', 'DELETE');

const roleToolsPath = (serverId: string) => `${serverPath(serverId)}/role-tools`;
/** Ask for something that needs all of a server's members, or gives roles one by one, which can take a while. */
const askSlowly = async <T>(userId: string, path: string, body: unknown): Promise<T> =>
  (await request(userId, path, 'POST', JSON.stringify(body), MEMBERS_TIMEOUT)).json();

export const fetchRoleTools = (userId: string, serverId: string) => ask<RoleToolsAnswer>(userId, roleToolsPath(serverId));
export const fetchRoleJob = (userId: string, serverId: string) => ask<RoleJobAnswer>(userId, `${roleToolsPath(serverId)}/job`);
export const postRoleCount = (userId: string, serverId: string, input: RoleChangeInput) =>
  askSlowly<RoleCountAnswer>(userId, `${roleToolsPath(serverId)}/count`, input);
export const postRoleChange = (userId: string, serverId: string, input: RoleChangeInput) => askSlowly<RoleJobAnswer>(userId, roleToolsPath(serverId), input);
export const cancelRoleJob = (userId: string, serverId: string, input: RoleCancelInput) =>
  ask<RoleJobAnswer>(userId, `${roleToolsPath(serverId)}/cancel`, 'POST', input);
export const postRolePick = (userId: string, serverId: string, input: RolePickInput) =>
  askSlowly<RolePickAnswer>(userId, `${roleToolsPath(serverId)}/random`, input);
