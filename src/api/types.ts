import type { ThemeName } from '../../art/themeNames';
import type { Card, CardKind, CardLine, CardOptions, CardProblem, CardStarts } from '../utility/cards/card';
import type { Block, BlockOf, Content, MessageContent, SlotBlock } from '../utility/messages/types';

export type { ThemeName };

export type {
  Box,
  ButtonAction,
  ButtonColor,
  Content,
  MessageButton,
  Part,
  Picture,
  PictureSource,
  RoleMode,
  SlotBlock,
  SlotName,
} from '../utility/messages/types';

/**
 * What the bot's API and the dashboard send each other. Only types, and only relative imports, as the dashboard uses this file too and is
 * a package of its own.
 */

/** A text with placeholders. Null is the default text. */
export type WelcomeText = Omit<BlockOf<'text'>, 'text'> & { text: string | null };
export type WelcomeBlock = WelcomeText | Exclude<Block, { type: 'text' }>;

/**
 * What a welcome or leave message is made of: the message builder's parts, with placeholders in the texts and in place of the links of
 * pictures. A box without a color has the one of its kind.
 */
export type WelcomeContent = Content<WelcomeBlock>;

/**
 * A welcome message's parts with slots for the bot's own, like the buttons of a ticket: what the messages around tickets and role menus
 * are made of. Which texts can be null, as they have a default, is told by their IDs.
 */
export type SlotContent = Content<WelcomeBlock | SlotBlock>;

export type WelcomeKind = 'welcome' | 'leave';

/** GET /bot: the bot itself, the only thing that can be asked without saying who asks. */
export interface BotAnswer {
  name: string;
  avatar: string;
  /** The link that adds it to a server, which `guild_id` can be put on. */
  invite: string;
}

/** GET /status: how the bot is doing, for the status page. A bot that's offline or starting answers nothing or 'unavailable'. */
export interface StatusAnswer {
  /** How long Discord took to answer its last heartbeat, in milliseconds, or null before the first one. */
  ping: number | null;
  /** When it last connected to Discord, as an ISO time. */
  since: string;
  servers: number;
  /** The theme it wears now, on its profile and on the website. */
  theme: ThemeName;
}

/** A stretch of time on the status page, like a day: how many of its minutes the bot was online, out of those it was keeping track. */
export interface StatusStretch {
  /** When it starts, as an ISO time. */
  start: string;
  online: number;
  /** None before the history began, and only the minutes that are over in the stretch that's going on. */
  tracked: number;
  /** Its average ping in milliseconds, or null when it wasn't online or hadn't heard back from Discord yet. */
  ping: number | null;
}

/** GET /status/history: each of the last days, oldest first, and the last day in short stretches. */
export interface StatusHistoryAnswer {
  days: StatusStretch[];
  recent: StatusStretch[];
}

/** GET /servers: the bot, and the servers it's on out of the ones that were asked about. */
export interface ServersAnswer {
  bot: BotAnswer;
  servers: ServerSummary[];
  /** Whether whoever asks is one of the bot's developers, who see every server. */
  isDeveloper: boolean;
}

export interface ServerSummary {
  id: string;
  name: string;
  icon: string | null;
  members: number;
}

/** A server on the website's leaderboards. */
export interface PublicServerSummary extends ServerSummary {
  /** What it's called in its leaderboards' address in place of its ID, if it picked something. */
  address: string | null;
}

export interface ServerCategory {
  id: string;
  name: string;
}

export interface ServerChannel {
  id: string;
  name: string;
  kind: 'text' | 'announcement' | 'voice' | 'stage' | 'forum';
  /** Whether messages can be posted in it at all, which they can't in a forum. */
  isText: boolean;
  /** Whether the bot is allowed to post there. */
  canPost: boolean;
  /** Whether the bot can see it at all, which pickers leave it out without. */
  canView: boolean;
  /** The ID of the category it's in, or null for one that's in none, which Discord shows on top. */
  categoryId: string | null;
}

export interface ServerRole {
  id: string;
  name: string;
  /** Its color as a number, or 0 for none, which Discord shows as the default one. */
  color: number;
  /** The picture uploaded as its icon, or null for none. */
  icon: string | null;
  /** The standard emoji used as its icon instead of a picture, or null for none. */
  emoji: string | null;
  /** Whether a button can give it: the bot is able to, and whoever asks is allowed to hand it out. */
  canGive: boolean;
}

export interface ServerEmoji {
  id: string;
  name: string;
  animated: boolean;
  /** Locked since the server lost the boosts it had for it, so nothing can use it, not even the bot. */
  isLocked?: boolean;
}

export interface ServerMember {
  id: string;
  name: string;
}

/** GET /servers/:id: everything of a server the pages pick from. */
export interface ServerAnswer extends ServerSummary {
  /** In the order Discord shows them, like the channels and roles. */
  categories: ServerCategory[];
  channels: ServerChannel[];
  roles: ServerRole[];
  emojis: ServerEmoji[];
  /** The bot's own emojis, which texts, buttons and role menus can have too, but not reactions. */
  botEmojis: ServerEmoji[];
  /** Whoever asks, who the messages are shown for. */
  member: ServerMember;
  /** The owner, who a placeholder mentions, or null while the bot doesn't know them. */
  owner: ServerMember | null;
}

/** A server the bot is on, as its developers see it. */
export interface AdminServerSummary extends ServerSummary {
  ownerId: string;
  /** The owner's name, or null while the bot doesn't know them. */
  ownerName: string | null;
  /** When the bot was added, and when the server was made. */
  joinedAt: number;
  createdAt: number;
}

/** GET /admin/servers: every server the bot is on, for its developers. */
export interface AdminServersAnswer {
  servers: AdminServerSummary[];
}

export interface AdminChannel {
  id: string;
  name: string;
  kind: ServerChannel['kind'] | 'category';
  /** Whether the bot can see it. */
  canView: boolean;
  /** The ID of the category it's in, or null for one that's in none, and for categories. */
  categoryId: string | null;
}

export interface AdminRole {
  id: string;
  name: string;
  color: number;
  /** How many have it, or null when the bot doesn't know all the members. */
  members: number | null;
  /** Whether it belongs to a bot or an integration, which Discord hands out by itself. */
  isManaged: boolean;
  isAdmin: boolean;
}

export interface AdminInvite {
  code: string;
  url: string;
  channel: string | null;
  inviter: string | null;
  uses: number;
  /** Null for no limit. */
  maxUses: number | null;
  /** Null for never. */
  expiresAt: number | null;
}

export type BlacklistKind = 'user' | 'server';

/** Whether an entry still counts, waits for an answer to its appeal, which is one that still counts, or ran out or was ended. */
export type BlacklistState = 'active' | 'appeals' | 'over';

/** How an entry was ended before it ran out: by hand, by a new one, or after an appeal. */
export type BlacklistEnding = 'lifted' | 'replaced' | 'appealed';

/** Someone on the developers' pages, like whoever a blacklist entry is about. Left out of lists for those Discord doesn't know anymore. */
export interface AdminPerson {
  id: string;
  username: string;
  name: string;
  avatar: string;
}

/** A time someone couldn't use the bot, or it didn't stay on a server. */
export interface BlacklistSummary {
  id: string;
  /** Counted up, like entry 12. */
  number: number;
  kind: BlacklistKind;
  /** The user's or the server's ID. */
  targetId: string;
  /** A server's name, or null for users, who are among the people, and for servers the bot never saw. */
  serverName: string | null;
  /** The developer who did it, or null once they deleted their data. */
  moderatorId: string | null;
  reason: string | null;
  createdAt: number;
  /** When it runs out, or null for good. */
  expiresAt: number | null;
  /** When it was ended before it ran out, and how. */
  endedAt: number | null;
  ending: BlacklistEnding | null;
  /** When they or someone who manages the server appealed on the website, and when that was turned down. An accepted appeal ends the entry. */
  appealedAt: number | null;
  appealDeniedAt: number | null;
}

export interface BlacklistLimits {
  reason: number;
  /** The longest an entry with an end can last from now, in days. */
  days: number;
}

/** GET /admin/blacklist?state=&search=&page=: a page of the blacklist's entries, newest first, for the developers. */
export interface BlacklistAnswer {
  entries: BlacklistSummary[];
  /** The state listed, or null for all of them. */
  state: BlacklistState | null;
  search: string;
  /** How many of each state the search finds, for the filter. */
  counts: Record<BlacklistState, number>;
  /** How many the filter finds, and the page shown of all pages, counted from 1. */
  total: number;
  page: number;
  pages: number;
  people: AdminPerson[];
  limits: BlacklistLimits;
}

/** GET /admin/blacklist/:id: an entry, with the other ones about the same user or server. */
export interface BlacklistEntryAnswer extends BlacklistSummary {
  /** Who ended it before it ran out, by hand or with a new entry, and why. */
  endedById: string | null;
  endReason: string | null;
  isActive: boolean;
  /** What was written and by whom, or null once they deleted their data. */
  appealText: string | null;
  appealedById: string | null;
  appealDeniedById: string | null;
  /** What they're told about why it was turned down. */
  appealAnswer: string | null;
  /** The newest of the other entries about them. */
  others: BlacklistSummary[];
  people: AdminPerson[];
  limits: BlacklistLimits;
}

/** POST /admin/blacklist, answered with the new entry. One that's still active about the same user or server ends with it. */
export interface BlacklistInput {
  kind: BlacklistKind;
  id: string;
  reason: string | null;
  /** When it runs out, or null for good. */
  expiresAt: number | null;
}

/** PUT /admin/blacklist/:id, and POST /admin/blacklist/:id/deny with what they're told about the appeal. */
export interface BlacklistReasonInput {
  reason: string | null;
}

/** POST /admin/blacklist/:id/lift: why it's ended, and whether that's after an appeal. One that's waiting on the website always is. */
export interface BlacklistLiftInput {
  reason: string | null;
  isAppealed: boolean;
}

/** How someone or a server is on the blacklist, or how their last entry ended with an appeal. */
export interface MyBlacklistEntry {
  reason: string | null;
  createdAt: number;
  /** When it runs out, or null for good. */
  expiresAt: number | null;
  /** The appeal, of which there's one per entry. */
  appeal: { text: string | null; at: number; deniedAt: number | null; answer: string | null } | null;
  /** When it was accepted, what they're told. Null while the entry is active. */
  accepted: { answer: string | null } | null;
}

/** GET /me/blacklist?servers=: whether they or servers they manage are on the blacklist, and how the appeals go. */
export interface MyBlacklistAnswer {
  mine: MyBlacklistEntry | null;
  servers: (MyBlacklistEntry & { id: string })[];
  /** The most characters of an appeal. */
  maxAppeal: number;
}

/** POST /me/blacklist?servers= */
export interface MyAppealInput {
  /** The server it's about, or null for themselves. */
  serverId: string | null;
  text: string;
}

/** PUT /admin/blacklist/:id/end: when an active entry runs out now, or null for good. */
export interface BlacklistEndInput {
  expiresAt: number | null;
}

export type FeedbackKind = 'bug' | 'feature';

/** Where a report stands. What each is called depends on the kind, like an accepted bug is confirmed and an accepted idea is planned. */
export type FeedbackStatus = 'open' | 'accepted' | 'done' | 'declined';

/** What the developers' list is filtered by: a status, or whatever waits for an answer from them. */
export type FeedbackState = FeedbackStatus | 'waiting';

/** A bug report or feature request about the bot itself, in a list. */
export interface FeedbackSummary {
  id: string;
  /** Counted up, like report 12. */
  number: number;
  kind: FeedbackKind;
  status: FeedbackStatus;
  title: string;
  createdAt: number;
  /** How often something was written about it since. */
  replies: number;
}

/** What was written about a report since, and when its status changed. */
export interface FeedbackMessage {
  id: string;
  byDeveloper: boolean;
  /** Null when only the status changed. */
  text: string | null;
  /** What the status was changed to with it, or null if it wasn't. */
  status: FeedbackStatus | null;
  at: number;
}

export interface FeedbackLimits {
  title: number;
  /** The most characters of a report, and of each answer. */
  text: number;
  /** How many someone can send in a day. */
  perDay: number;
}

export interface AdminFeedbackSummary extends FeedbackSummary {
  authorId: string;
  /** Whether there's something the developers didn't answer yet. */
  isWaiting: boolean;
}

/** GET /admin/feedback?kind=&state=&search=&page=: a page of the reports, newest first, for the developers. */
export interface AdminFeedbackAnswer {
  items: AdminFeedbackSummary[];
  /** What's listed, or null for all of them. */
  kind: FeedbackKind | null;
  state: FeedbackState | null;
  search: string;
  /** How many there are in each state of the kind and search, for the filter. */
  counts: Record<FeedbackState, number>;
  /** How many the filter finds, and the page shown of all pages, counted from 1. */
  total: number;
  page: number;
  pages: number;
  people: AdminPerson[];
}

/** GET /admin/feedback/:id: a report with everything written about it, for the developers. */
export interface AdminFeedbackItemAnswer extends AdminFeedbackSummary {
  text: string;
  /** Where it was sent from: the website, a server, whose name is null once the bot isn't on it, or DMs. */
  source: 'website' | 'dm' | { id: string; name: string | null };
  /** With who wrote each, or null for a developer who deleted their data. */
  messages: (FeedbackMessage & { authorId: string | null })[];
  people: AdminPerson[];
  limits: FeedbackLimits;
  /** After answering, whether they got the DM about it, or null when there was nothing to tell. */
  isDelivered?: boolean | null;
}

/** POST /admin/feedback/:id: an answer, another status, or both, which are told in one DM. */
export interface FeedbackAnswerInput {
  text: string | null;
  status: FeedbackStatus;
}

/** GET /me/feedback: what they sent, newest first. */
export interface MyFeedbackAnswer {
  items: FeedbackSummary[];
  /** When they can send the next one, or null if they can now. */
  nextAt: number | null;
  limits: FeedbackLimits;
}

/** GET /me/feedback/:id: one they sent, with everything written about it. */
export interface MyFeedbackItemAnswer extends FeedbackSummary {
  text: string;
  messages: FeedbackMessage[];
  limits: FeedbackLimits;
}

/** POST /me/feedback?locale=, answered with the new one. */
export interface MyFeedbackInput {
  kind: FeedbackKind;
  title: string;
  text: string;
}

/** POST /me/feedback/:id */
export interface MyFeedbackReplyInput {
  text: string;
}

/** GET /admin/servers/:id: everything about a server the bot can tell its developers. */
export interface AdminServerAnswer extends AdminServerSummary {
  /** Their username, and the name they picked to show everywhere, or null for none. */
  owner: { id: string; name: string; globalName: string | null; avatar: string } | null;
  /** About how many are online, or null when Discord didn't say. */
  online: number | null;
  /** Null when the bot doesn't know all the members. */
  bots: number | null;
  boostLevel: number;
  boosts: number;
  locale: string;
  description: string | null;
  vanityUrl: string | null;
  features: FeaturesAnswer;
  /** What the bot's features use that it wasn't given. */
  missingPermissions: string[];
  /** Null when the bot may not see them, which takes Manage Server. */
  invites: AdminInvite[] | null;
  /** Categories and channels, in the order Discord shows them. */
  channels: AdminChannel[];
  /** From the highest down, without @everyone. */
  roles: AdminRole[];
  /** By name, like Discord's list. */
  emojis: AdminEmoji[];
  stickers: AdminSticker[];
}

export interface AdminMember {
  id: string;
  username: string;
  /** The name they picked to show everywhere, and the one they have on the server, or null for none. */
  globalName: string | null;
  nickname: string | null;
  avatar: string;
  isBot: boolean;
  /** Null when Discord doesn't say, which it does for some who joined long ago. */
  joinedAt: number | null;
  /** When their account was made. */
  createdAt: number;
  /** From the highest down, without @everyone, as IDs of the server's roles. */
  roleIds: string[];
}

export type AdminMemberSort = 'newest' | 'oldest' | 'newAccounts' | 'oldAccounts' | 'name';

/** GET /admin/servers/:id/members, with `query` for a part of a name or ID, `roles` they all have (IDs with commas), `sort`, `page` from 1 and `size`. */
export interface AdminMembersAnswer {
  members: AdminMember[];
  /** How many were found, and the page shown out of how many, which is the last one if a later one was asked for. */
  total: number;
  page: number;
  pages: number;
  /** How they can be listed, and how many a page can have, the first being the default. */
  sorts: AdminMemberSort[];
  sizes: number[];
}

export interface AdminEmoji {
  id: string;
  name: string;
  url: string;
  /** Locked since the server lost the boosts it had for it. */
  isLocked: boolean;
}

export interface AdminSticker {
  id: string;
  name: string;
  /** Null for an animated one in Discord's Lottie format, which isn't a picture. */
  url: string | null;
}

/** The features a server can set up, named like their category in /help. */
export type FeatureName =
  | 'leveling'
  | 'counting'
  | 'birthdays'
  | 'starboard'
  | 'suggestions'
  | 'welcome'
  | 'logs'
  | 'role-menus'
  | 'temporary-voice'
  | 'sticky-messages'
  | 'giveaways'
  | 'tickets'
  | 'modmail'
  | 'custom-messages'
  | 'tags'
  | 'stats-channels'
  | 'social-alerts';

export interface FeatureState {
  /** Whether it does something there: it's turned on and has what it needs, like a channel. */
  on: boolean;
  /** How many there are of what a server can have several of, like role menus, or null for the others. */
  count: number | null;
  /** Whether it's turned on, even if nothing of it is active, or null if there's nothing to turn on, as it isn't set up yet. */
  enabled: boolean | null;
  /** For leveling and counting: whether the server's leaderboard is on the website, which the overview links to. */
  hasLeaderboard?: boolean;
}

/** What the overview has a card of: the features, with leave messages apart from welcome messages and join roles. */
export type FeatureCardName = FeatureName | 'farewell';

/** GET /servers/:id/features. */
export type FeaturesAnswer = Record<FeatureCardName, FeatureState>;

/** PUT /servers/:id/features/:name, which answers with all of them. */
export interface FeatureInput {
  enabled: boolean;
}

/**
 * What a placeholder is filled with for whoever asks, by the style after its colon in lower case, and by '' without one. A style that isn't
 * there isn't one it takes.
 */
export type PlaceholderAnswer = Record<string, string>;

export interface WelcomeMessageInput {
  enabled: boolean;
  channelId: string | null;
  /** Whether bots get one too. */
  bots: boolean;
  /** Mentions in its texts are written by name, like #rules. */
  content: WelcomeContent;
}

export type WelcomeMessages = Record<WelcomeKind, WelcomeMessageInput>;

/** A custom message of the server, which a button can show. */
export interface CustomMessageInfo {
  id: string;
  name: string;
  /** Whether members can be shown it: it was posted, or made live if only buttons show it. */
  isPosted: boolean;
}

/** GET and PUT /servers/:id/welcome. */
export interface WelcomeAnswer {
  messages: WelcomeMessages;
  joinRoles: JoinRolesSettings;
  /** Which version of the messages this is, sent back when saving, so changes someone else made meanwhile aren't undone. */
  version: string;
  /** What messages that weren't changed have, in the server's language. */
  defaults: { text: Record<WelcomeKind, string>; color: Record<WelcomeKind, number>; content: WelcomeContent };
  placeholders: Record<string, PlaceholderAnswer>;
  /** In the order they were created. */
  customMessages: CustomMessageInfo[];
  cards: CardsAnswer<WelcomeKind>;
  /** When the placeholders were filled, in milliseconds, which dates are shown relative to. */
  now: number;
  /** How many roles each list of join roles can have. */
  limits: { joinRoles: number };
}

/** The roles everyone gets when they join, which are on the welcome page. */
export interface JoinRolesSettings {
  enabled: boolean;
  memberRoles: string[];
  /** Bots get these instead of the members' ones. */
  botRoles: string[];
}

export interface WelcomeSaveInput {
  messages: WelcomeMessages;
  joinRoles: JoinRolesSettings;
  version: string;
}

/** POST /servers/:id/welcome/test: post a message as it is on the page, with whoever asks as the member. */
export interface WelcomeTestInput {
  kind: WelcomeKind;
  channelId: string | null;
  content: WelcomeContent;
}

export interface WelcomeTestAnswer {
  url: string;
}

/** What the card designer offers. */
export interface CardsAnswer<Kind extends CardKind> {
  /** The looks a card can start from, by the kind of message, whose words are its own. The first is the one new cards have. */
  presets: Record<Kind, CardPresetAnswer[]>;
  options: CardOptions;
  /** What a part says once it's switched on on a card that never had it. */
  starts: Record<Kind, CardStarts>;
  /** What a line that's added starts as. */
  newLine: CardLine;
}

/** A ready-made look of a card, with the two colors its button shows. */
export interface CardPresetAnswer {
  id: string;
  swatch: [string, string];
  card: Card;
}

/** POST /servers/:id/cards: draw a card as it is in the designer, with an example of its kind of message. */
export interface CardDrawInput {
  kind: CardKind;
  card: Card;
}

/** A card drawn for whoever designs it, with the pictures it couldn't load. */
export interface CardDrawAnswer {
  /** The picture, as a data link. */
  picture: string;
  problems: CardProblem[];
}

/** A channel, category or role that earns more or less XP. */
export interface LevelingMultiplier {
  id: string;
  multiplier: number;
}

/** A server's leaderboards that everyone can see on the website. */
export type PublicBoard = 'leveling' | 'counting';

/** Who it is on a leaderboard everyone can see, unless they hid themselves or left the server. */
export type PublicPerson = { name: string; avatar: string } | 'hidden' | 'left';

/** Where whoever is looking is, if they're logged in and on the leaderboard. */
export type PublicViewer = { rank: number; page: number; isHidden: boolean } | null;

/**
 * What servers are ranked by in counting: their highest number, how far they are now, or how many numbers were counted there. Or their
 * members, by how many they counted.
 */
export type GlobalBoard = 'highest' | 'current' | 'counted' | 'members';

/** A server with a leaderboard on the website, and which ones it has there. */
export interface PublicServer extends PublicServerSummary {
  boards: PublicBoard[];
}

/** GET /leaderboards/servers?search=: the servers with a leaderboard on the website, by name. */
export interface PublicServersAnswer {
  /** The best ones first, and not all of them if there are many. */
  servers: PublicServer[];
  /** How many there are in all. */
  total: number;
}

/** GET /leaderboards/leveling: XP across all servers that are on the website, before multipliers. */
export interface GlobalLevelingAnswer {
  board: 'servers' | 'members';
  period: 'allTime' | 'weekly' | 'monthly';
  /** When the period starts over. All time never does. */
  resetsAt: number | null;
  /** From 1. */
  page: number;
  pages: number;
  /** How many servers or people are on it. */
  total: number;
  /** Empty on the members' board, like members on the other. */
  servers: { rank: number; xp: number; people: number; server: PublicServerSummary }[];
  /** With how many of the servers they earned it on. */
  members: { rank: number; xp: number; servers: number; isViewer: boolean; person: PublicPerson }[];
}

/** GET /leaderboards/counting: counting across all servers that are on the website. */
export interface GlobalLeaderboardAnswer {
  board: GlobalBoard;
  /** From 1. */
  page: number;
  pages: number;
  /** How many servers or people are on it. */
  total: number;
  /** Empty on the members' board, like members on the others. */
  servers: {
    rank: number;
    value: number;
    /** When they got there. Not known for how many were counted. */
    at: number | null;
    /** How many wrong numbers end a run, or null if none do, which makes it a lot easier. */
    lives: number | null;
    server: PublicServerSummary;
  }[];
  members: (PublicCounter & { isViewer: boolean })[];
}

export interface PublicCounter {
  rank: number;
  counted: number;
  /** In percent. */
  accuracy: number;
  person: PublicPerson;
}

/** GET /leaderboards/:id/counting: a server's counting game and who counted the most in it. */
export interface PublicCountingAnswer {
  server: PublicServerSummary;
  boards: PublicBoard[];
  page: number;
  pages: number;
  total: number;
  game: {
    current: number;
    highest: number;
    highestAt: number | null;
    /** How many numbers were counted in all runs together. */
    counted: number;
    runs: number;
    /** Null where wrong numbers don't end a run. */
    lives: { left: number; max: number } | null;
    /** Its place among all servers by the highest number, or null before anyone counted. */
    globalRank: number | null;
  };
  viewer: PublicViewer;
  entries: PublicCounter[];
}

/** GET /leaderboards/:id/leveling: a page of a server's leaderboard, for everyone, if the server has it on the website. */
export interface PublicLeaderboardAnswer {
  server: PublicServerSummary;
  boards: PublicBoard[];
  /** The server's rounds, the shortest first, with what each goes by in the address. */
  rounds: (RoundInfo & { key: string })[];
  /** Which of them this is, or null for all-time. */
  round: string | null;
  /** From 1. */
  page: number;
  pages: number;
  /** How many people are on it. */
  total: number;
  /** When it starts over, or null for the one that doesn't. */
  resetsAt: number | null;
  viewer: PublicViewer;
  entries: PublicLeaderboardEntry[];
}

export interface PublicLeaderboardEntry {
  rank: number;
  xp: number;
  level: number;
  /** How far they are to the next level, from 0 to 1. */
  progress: number;
  person: PublicPerson;
}

/** PUT /servers/:id/leaderboard-address, which leveling and counting share. */
export interface LeaderboardAddressAnswer {
  /** Null while it's the server's ID. */
  address: string | null;
  /** How short and long it can be. */
  limits: { min: number; max: number };
}

export interface LeaderboardAddressInput {
  /** Words of a to z and numbers, with one - between them, or null for none. */
  address: string | null;
  /** The page it's changed on, which the history shows. */
  page: PublicBoard;
}

/** Everything of /leveling-config. Channel lists can have categories too, which stand for every channel in them. */
export interface LevelingSettings {
  enabled: boolean;
  voiceXp: boolean;
  /** Whether everyone can see the leaderboard on the website. */
  publicLeaderboard: boolean;
  levelUpMessages: boolean;
  /** Null announces level ups where they happen. */
  levelUpChannelId: string | null;
  /** A role is the reward for one level at most. */
  rewards: { roleId: string; level: number }[];
  channelMultipliers: LevelingMultiplier[];
  roleMultipliers: LevelingMultiplier[];
  /** Where the winners of rounds are announced. Without one, they aren't. */
  winnersChannelId: string | null;
  ignoredChannels: string[];
  /** If there are any, only these earn XP. */
  enabledChannels: string[];
  ignoredRoles: string[];
  enabledRoles: string[];
}

/** GET and PUT /servers/:id/leveling. */
export interface LevelingAnswer {
  settings: LevelingSettings;
  /** Which version of the settings this is, like a welcome message's. */
  version: string;
  /** The most rewards or filters, the most multipliers of a kind, and the highest level and multiplier. */
  limits: { list: number; multipliers: number; level: number; multiplier: number };
  website: LeaderboardAddressAnswer;
}

export interface LevelingSaveInput {
  settings: LevelingSettings;
  version: string;
}

export type RoundUnit = 'days' | 'weeks' | 'months';
/** How long a round is, like 3 days. Weeks start on Mondays and months on the 1st. */
export interface RoundLength {
  every: number;
  unit: RoundUnit;
}

/** A leaderboard that starts over, with a winner each time. */
export interface RoundInfo extends RoundLength {
  id: string;
  /** Null is a name by its length, like Weekly. */
  name: string | null;
}

/** Which texts a round has: a week or month without a name of its own has some that call it that. */
export type RoundKind = 'weekly' | 'monthly' | 'round';

export interface RoundSummary extends RoundInfo {
  /** The one going on, from its first moment up to the first one after it. */
  from: number;
  to: number;
  /** Who earned the most in it so far, or null if nobody did yet. */
  leader: string | null;
}

export interface RoundLimits {
  /** The most rounds a server can have. */
  rounds: number;
  name: number;
  /** The longest a round can be in each unit. */
  length: Record<RoundUnit, number>;
}

/** GET /servers/:id/leveling-rounds: the shortest first. */
export interface RoundsAnswer {
  /** Whether leveling is on, as no round goes on while it's off. */
  enabled: boolean;
  rounds: RoundSummary[];
  limits: RoundLimits;
}

/** POST /servers/:id/leveling-rounds. */
export interface RoundCreateInput extends RoundLength {
  name: string | null;
}
export interface RoundCreateAnswer {
  id: string;
}

export interface RoundSettings extends RoundLength {
  name: string | null;
  /** The winner's role, which moves on to the next one. */
  roleId: string | null;
  announce: boolean;
}

/** GET and PUT /servers/:id/leveling-rounds/:roundId. DELETE deletes it, with who won it. */
export interface RoundAnswer {
  id: string;
  /** What it's called, in the server's language. */
  shownName: string;
  settings: RoundSettings;
  /** Which version of the settings this is, like a welcome message's. */
  version: string;
  enabled: boolean;
  /** Where winners are announced, from the leveling settings. */
  winnersChannelId: string | null;
  /** The one going on. */
  now: { from: number; to: number; members: number; top: { userId: string; xp: number; messages: number; counted: number; voice: number }[] };
  /** The last ones that ended, the newest first. */
  past: {
    from: number;
    to: number;
    /** Null when nobody won, or the winner deleted their data. */
    winnerId: string | null;
    /** What the winner earned, 0 when nobody did, or null for wins from before it was noted. */
    xp: number | null;
  }[];
  people: CasePerson[];
  limits: RoundLimits;
}

export interface RoundSaveInput {
  settings: RoundSettings;
  version: string;
}

/** The announcements of leveling: someone's level up, and who won a round. */
export type LevelingMessageKind = 'levelUp' | RoundKind;
export interface LevelingMessage {
  /** It has no slots. Its texts take the placeholders of welcome messages and some of their own. Mentions are written by name. */
  content: SlotContent;
  /**
   * How the line looks that one of its placeholders puts in: the sentence about the roles of a level, or each line of a ranking. It has
   * placeholders of its own. Null is the default.
   */
  line: string | null;
  /** The sentence about the roles of a level when it has several, as the line is for one. Null is the default. A ranking doesn't use it. */
  lineMany: string | null;
  /** How many places the ranking has. A level up has none, so it does nothing there. */
  places: number;
}
/** The level up's as levelUp, and each round's by its ID. */
export type LevelingMessages = Record<string, LevelingMessage>;

/** GET and PUT /servers/:id/leveling-messages. */
export interface LevelingMessagesAnswer {
  /** What isn't by kind here is by the same names. */
  messages: LevelingMessages;
  /** The rounds, the shortest first, with which kind each one's message is. */
  rounds: (RoundInfo & { kind: RoundKind })[];
  /** Which version of the messages this is, like a welcome message's. */
  version: string;
  /** Where each is posted, from the leveling settings: null for where a level up happened. Off when it isn't announced at all. */
  channels: Record<string, { isOn: boolean; channelId: string | null }>;
  /** What each placeholder is filled with for whoever asks, by its name, in an example of each. */
  placeholders: Record<string, Record<string, PlaceholderAnswer>>;
  /**
   * What the placeholders of the line are filled with in each line of the example. Those about the server
   * aren't in there, as they're the same as the message's.
   */
  lines: Record<string, Record<string, PlaceholderAnswer>[]>;
  cards: CardsAnswer<LevelingMessageKind>;
  /** Who else is mentioned in the examples. */
  people: { id: string; name: string }[];
  customMessages: CustomMessageInfo[];
  /** When the placeholders were filled, in milliseconds. */
  now: number;
  defaults: Record<LevelingMessageKind, SlotMessageDefaults & { line: string; lineMany: string }>;
  /** How many roles the example level up comes with, which decides which of its lines the preview shows. */
  exampleRoles: number;
  /** How long the line can be, and how many places a ranking can have. */
  limits: { line: number; places: number };
}

export interface LevelingMessagesSaveInput {
  messages: LevelingMessages;
  version: string;
}

/** Everything of /counting-config. */
export interface CountingSettings {
  enabled: boolean;
  /** Null while there's no game yet. One gets started by saving a channel. */
  channelId: string | null;
  /** How many wrong numbers a run survives, or null for unlimited. */
  maxLives: number | null;
  /** Whether milestones give back a life. */
  regenerateLives: boolean;
  allowMath: boolean;
  milestoneReactions: boolean;
  /** Whether everyone can see the game on the website. */
  publicLeaderboard: boolean;
}

/** GET and PUT /servers/:id/counting. */
export interface CountingAnswer {
  settings: CountingSettings;
  /** Which version of the settings this is, like a welcome message's. */
  version: string;
  /** What `maxLives` can be, besides null. */
  lives: number[];
  /** The text channels the bot is missing permissions in to run the game, which are more than for posting. */
  blockedChannels: string[];
  website: LeaderboardAddressAnswer;
}

export interface CountingSaveInput {
  settings: CountingSettings;
  version: string;
}

/** Buttons on a message the bot posts, or reactions on one that's already there. */
export type RoleMenuStyle = 'buttons' | 'reactions';

/** Why a menu isn't there for members, or not all of it. */
export type RoleMenuProblem =
  /** It has no roles yet, so there's nothing to post. */
  | 'noRoles'
  /** Its channel was deleted. */
  | 'channelGone'
  /** The bot isn't allowed to post, or to react, in its channel. */
  | 'permissions'
  | 'notPosted'
  /** The message a reaction menu was on was deleted. */
  | 'messageGone'
  /** The bot couldn't add all reactions, as a message only takes so many. */
  | 'missingReactions';

export interface RoleMenuStatus {
  problem: RoleMenuProblem | null;
  /** The message members use it on, if there's one. */
  url: string | null;
}

export interface RoleMenuSummary extends RoleMenuStatus {
  id: string;
  /** What it's called for admins, also when it has no name of its own. */
  name: string;
  style: RoleMenuStyle;
  channelId: string;
  /** How many roles it has. */
  roles: number;
  enabled: boolean;
}

/** GET and PUT /servers/:id/role-menus. */
export interface RoleMenusAnswer {
  settings: RoleMenusSettings;
  /** In the order they were created. */
  menus: RoleMenuSummary[];
  limits: { menus: number; name: number };
}

export interface RoleMenusSettings {
  /** Whether any of the menus work. */
  enabled: boolean;
}

/** POST /servers/:id/role-menus. */
export interface RoleMenuCreateInput {
  name: string;
  /** The channel the bot posts it in, or the link of a message that's already there and gets reactions. */
  target: { style: RoleMenuStyle; channelId: string } | { style: 'reactions'; link: string };
}

export interface RoleMenuCreateAnswer {
  id: string;
}

export interface RoleMenuSettings {
  /** Only for admins. Null for menus from before they had names. */
  name: string | null;
  /**
   * With the slots roleList, and roleButtons for buttons. Mentions are written by name. A menu on a message that isn't the bot's has the
   * default one, which nothing shows.
   */
  message: SlotContent;
  /** Menus on a message that isn't the bot's are moved with their message instead. */
  channelId: string;
  enabled: boolean;
  /** Whether members can only have one of the roles at a time. */
  singleChoice: boolean;
  /** Whether taking a reaction back takes the role away too. */
  removeOnUnreact: boolean;
  /** Members need one of these, if there are any. */
  requiredRoleIds: string[];
  /** In the order of their buttons. */
  roles: { roleId: string; emoji: string }[];
}

/** GET and PUT /servers/:id/role-menus/:menu, and POST to .../post and .../move. */
export interface RoleMenuAnswer {
  id: string;
  style: RoleMenuStyle;
  /** Whether the bot posts the message. Reactions can also be on one that's already there. */
  ownMessage: boolean;
  /** What it's called for admins, also when it has no name of its own. */
  shownName: string;
  settings: RoleMenuSettings;
  /** Which version of the settings this is, like a welcome message's. */
  version: string;
  status: RoleMenuStatus;
  /** Whether role menus are turned on for the server at all. */
  isFeatureOn: boolean;
  customMessages: CustomMessageInfo[];
  /** When it was asked, in milliseconds, which dates are shown relative to. */
  now: number;
  defaults: SlotMessageDefaults;
  /** What the menu says while it's off, in the server's language. */
  words: { disabled: string };
  /** The message's texts can be `text` long together, of which each role takes its emoji's length and `role`. */
  limits: { roles: number; name: number; text: number; role: number };
}

export interface RoleMenuSaveInput {
  settings: RoleMenuSettings;
  version: string;
}

/** POST /servers/:id/role-menus/:menu/move: put a reaction menu on another message. */
export interface RoleMenuMoveInput {
  link: string;
}

/** Why a panel isn't there for members. */
export type TicketPanelProblem =
  /** It has no ticket types yet, so there's nothing to post. */
  | 'noTypes'
  /** Its channel was deleted. */
  | 'channelGone'
  /** The bot isn't allowed to post in its channel. */
  | 'permissions'
  | 'notPosted';

export interface TicketPanelStatus {
  problem: TicketPanelProblem | null;
  /** The posted message, if there's one. */
  url: string | null;
}

export interface TicketPanelSummary extends TicketPanelStatus {
  id: string;
  name: string;
  channelId: string;
  /** How many ticket types it has. */
  types: number;
  enabled: boolean;
}

/** GET and PUT /servers/:id/tickets. */
export interface TicketsAnswer {
  settings: TicketsSettings;
  /** In the order they were created. */
  panels: TicketPanelSummary[];
  limits: { panels: number; name: number };
}

export interface TicketsSettings {
  /** Whether tickets can be opened from any of the panels. */
  enabled: boolean;
}

/** POST /servers/:id/tickets. */
export interface TicketPanelCreateInput {
  name: string;
  channelId: string;
}

/** The ID of the panel or ticket type that was created. */
export interface TicketCreateAnswer {
  id: string;
}

export interface TicketPanelSettings {
  /** Only for admins. */
  name: string;
  /** Its message, with the slot ticketTypes. Mentions are written by name, like #rules. */
  message: SlotContent;
  channelId: string;
  enabled: boolean;
  /** Whether the types are picked from a dropdown instead of a button each. */
  useSelect: boolean;
  /** All of its types, in the order of their buttons. */
  typeIds: string[];
}

/** A channel per ticket, or a private thread under the panel's channel. */
export type TicketMode = 'channel' | 'thread';

/** Why tickets can't be opened: the bot is missing permissions, or the panel's channel can't have private threads. */
export type TicketTypeProblem = 'permissions' | 'noThreads';

export interface TicketTypeSummary {
  id: string;
  name: string;
  emoji: string | null;
  description: string | null;
  mode: TicketMode;
  staffRoleIds: string[];
  problem: TicketTypeProblem | null;
}

/** What a message with slots has where nothing was changed, in the server's language. */
export interface SlotMessageDefaults {
  content: SlotContent;
  /** What texts that are null say, by their IDs. */
  texts: Record<string, string>;
  /** The color of boxes without one. */
  color: number;
}

/** GET and PUT /servers/:id/tickets/:panel, and POST to .../post. */
export interface TicketPanelAnswer {
  id: string;
  settings: TicketPanelSettings;
  /** Which version of the settings this is, like a welcome message's. */
  version: string;
  status: TicketPanelStatus;
  types: TicketTypeSummary[];
  /** Whether tickets are turned on for the server at all. */
  isFeatureOn: boolean;
  customMessages: CustomMessageInfo[];
  /** When it was asked, in milliseconds, which dates are shown relative to. */
  now: number;
  defaults: SlotMessageDefaults;
  /** What the slot of the types says, in the server's language: the note while they're off, and what's in the dropdown before one is picked. */
  words: { disabled: string; placeholder: string };
  limits: { types: number; name: number };
}

export interface TicketPanelSaveInput {
  settings: TicketPanelSettings;
  version: string;
}

/** POST /servers/:id/tickets/:panel/types. */
export interface TicketTypeCreateInput {
  name: string;
}

export interface TicketTypeSettings {
  name: string;
  emoji: string | null;
  /** Shown in the dropdown of a panel that uses one. */
  description: string | null;
  mode: TicketMode;
  /** Where its channels open, or null for the category the panel's channel is in. */
  categoryId: string | null;
  /** Where its channels move once they're closed, or null to leave them where they are. */
  closedCategoryId: string | null;
  /** What tickets are called, with placeholders like {number}. Null is the default. */
  nameFormat: string | null;
  staffRoleIds: string[];
  pingStaff: boolean;
  /** How many open tickets someone can have at once. */
  maxOpen: number;
  logChannelId: string | null;
  /**
   * The first message of a ticket, with the slots ticketAnswers and ticketButtons. Its texts take the placeholders of welcome messages and
   * those about the ticket. Mentions are written by name.
   */
  message: SlotContent;
  /** Asked in a popup before a ticket opens. */
  questions: string[];
  /** Hours without a message after which a ticket is closed, or null for never. */
  autoCloseHours: number | null;
  rating: boolean;
  dmTranscript: boolean;
}

/** GET, PUT and DELETE /servers/:id/ticket-types/:type. */
export interface TicketTypeAnswer {
  id: string;
  panel: { id: string; name: string };
  settings: TicketTypeSettings;
  version: string;
  /** What keeps tickets from opening, by where they'd open: in the panel's category, or as a thread. */
  problems: { panelCategory: TicketTypeProblem | null; thread: TicketTypeProblem | null };
  /** Categories the bot isn't allowed to make ticket channels in. */
  blockedCategories: string[];
  /** Channels the bot isn't allowed to post logs in. */
  blockedLogChannels: string[];
  /** What each placeholder is filled with for whoever asks, by its name, in an example of a ticket. */
  placeholders: Record<string, PlaceholderAnswer>;
  customMessages: CustomMessageInfo[];
  now: number;
  defaults: SlotMessageDefaults & { nameFormat: string };
  /** The number of the example as it's in its name, and the buttons every ticket has, in the server's language. */
  example: { number: string; close: { label: string; emoji: string }; claim: { label: string; emoji: string } };
  choices: { maxOpen: number[]; autoCloseHours: number[] };
  limits: {
    name: number;
    description: number;
    nameFormat: number;
    staffRoles: number;
    questions: number;
    question: number;
    /** How long the message's texts can be together, of which each question takes some for its answer. */
    text: number;
    answer: number;
  };
}

export interface TicketTypeSaveInput {
  settings: TicketTypeSettings;
  version: string;
}

/**
 * How far a custom message is: only a draft, up to date, with changes members don't see yet, or with its post deleted in Discord. One without
 * a channel is posted once buttons show it.
 */
export type CustomMessageState = 'draft' | 'posted' | 'changed' | 'gone';

export interface CustomMessageStatus {
  state: CustomMessageState;
  /** Why it can't be posted: its channel was deleted, or the bot isn't allowed to post there. */
  problem: 'channelGone' | 'permissions' | null;
  /** The posted message, if there's one. */
  url: string | null;
}

export interface CustomMessageSummary extends CustomMessageStatus {
  id: string;
  name: string;
  /** Null for one that only buttons show. */
  channelId: string | null;
}

/** GET /servers/:id/messages. */
export interface CustomMessagesAnswer {
  /** In the order they were created. */
  messages: CustomMessageSummary[];
  limits: { messages: number; name: number };
}

/** POST /servers/:id/messages. */
export interface CustomMessageCreateInput {
  name: string;
  channelId: string | null;
}

export interface CustomMessageCreateAnswer {
  id: string;
}

export interface CustomMessageSettings {
  /** Only for admins. */
  name: string;
  channelId: string | null;
  /** The draft. Mentions in its texts are written by name, like #rules, and no text is null, as there's no default one. */
  content: WelcomeContent;
}

/** A picture uploaded for custom messages. */
export interface UploadedPicture {
  id: string;
  name: string;
  size: number;
}

/** GET and PUT /servers/:id/messages/:message, and POST to .../post and .../discard. DELETE takes `?post=keep` to leave its post in the channel. */
export interface CustomMessageAnswer {
  id: string;
  settings: CustomMessageSettings;
  /** Which version of the settings this is, like a welcome message's. */
  version: string;
  status: CustomMessageStatus;
  /** Whether what members see has buttons that stop working once the message is deleted, which are all but links. */
  hasBotButtons: boolean;
  /** The uploaded pictures the draft uses. */
  uploads: UploadedPicture[];
  /** In the order they were created. */
  customMessages: CustomMessageInfo[];
  cards: CardsAnswer<'custom'>;
  /** The most uploaded pictures in a message, and how big they can be together. */
  limits: { name: number; uploads: number; uploadSize: number };
  /** When it was asked, in milliseconds, which dates are shown relative to. */
  now: number;
}

export interface CustomMessageSaveInput {
  settings: CustomMessageSettings;
  version: string;
}

export interface TagSummary {
  id: string;
  /** What members write after /tag. */
  name: string;
  /** Whether it's only a text, which can be changed in Discord too. */
  isText: boolean;
  /** Whether it has a command of its own, like /rules. */
  hasCommand: boolean;
}

/** GET /servers/:id/tags. */
export interface TagsAnswer {
  /** Whether members can post them, which the feature's switch decides. */
  enabled: boolean;
  /** By name. */
  tags: TagSummary[];
  limits: { tags: number; name: number; text: number };
}

/** POST /servers/:id/tags: a new tag starts as a text. */
export interface TagCreateInput {
  name: string;
  text: string;
}

export interface TagCreateAnswer {
  id: string;
}

export interface TagSettings {
  name: string;
  /** Whether it has a command of its own, like /rules, besides /tag. */
  hasCommand: boolean;
  /** What it posts. Mentions in its texts are written by name, like #rules, and no text is null, as there's no default one. */
  content: WelcomeContent;
}

/** GET and PUT /servers/:id/tags/:tag. DELETE deletes it. */
export interface TagAnswer {
  id: string;
  settings: TagSettings;
  /** Which version of the settings this is, like a custom message's. */
  version: string;
  /** The uploaded pictures it uses. */
  uploads: UploadedPicture[];
  /** For buttons that show one, in the order they were created. */
  customMessages: CustomMessageInfo[];
  cards: CardsAnswer<'custom'>;
  limits: { name: number; uploads: number; uploadSize: number };
  /** When it was asked, in milliseconds, which dates are shown relative to. */
  now: number;
}

export interface TagSaveInput {
  settings: TagSettings;
  version: string;
}

/** What a stats channel counts. */
export type StatsKind = 'members' | 'humans' | 'bots' | 'boosts' | 'role';

export interface StatsChannelSettings {
  /** Made up by the page for a new one, until it's saved. */
  id: string;
  /** Its voice channel, or null for a new one, which the bot makes when it's saved. */
  channelId: string | null;
  kind: StatsKind;
  /** The role whose members it counts, for the role kind. */
  roleId: string | null;
  /** Its name, with {count} for the number and {role} for the role's name. */
  name: string;
  /** Where a new one is made, or null for the top of the server. Only for new ones. */
  categoryId: string | null;
}

export interface StatsPageSettings {
  /** Whether their names are kept up to date, which the feature's switch decides. */
  enabled: boolean;
  /** In the order they were made. */
  channels: StatsChannelSettings[];
}

/** GET and PUT /servers/:id/stats-channels. */
export interface StatsAnswer {
  settings: StatsPageSettings;
  version: string;
  limits: { channels: number; name: number };
  /** What each kind counts right now, for the names' previews, and each role's members. */
  counts: Record<Exclude<StatsKind, 'role'>, number> & { roles: Record<string, number> };
  /** The name a new one of each kind starts with, in the server's language. */
  defaults: Record<StatsKind, string>;
  /** Categories where the bot can't make them. */
  blockedCategories: string[];
  /** Whether it can make them outside of any category. */
  canUseServer: boolean;
}

export interface StatsSaveInput {
  settings: StatsPageSettings;
  version: string;
}

/** Where a social alert's posts come from. */
export type AlertPlatform = 'youtube' | 'twitch' | 'kick' | 'bluesky' | 'rss' | 'music' | 'podcast';
/** What an alert posts of a platform with videos and streams. */
export type AlertPosts = 'all' | 'videos' | 'streams';

export interface SocialAlertSummary {
  id: string;
  platform: AlertPlatform;
  /** What it follows, as it's shown, like the channel's name. */
  label: string;
  channelId: string;
  enabled: boolean;
  /** Where its posts can be seen. */
  link: string;
}

/** GET /servers/:id/social-alerts. */
export interface SocialAlertsAnswer {
  /** Whether anything is posted, which the feature's switch decides. */
  enabled: boolean;
  /** In the order they were made. */
  alerts: SocialAlertSummary[];
  /** The platforms new ones can follow, as Twitch and Kick need the bot's own keys. */
  platforms: AlertPlatform[];
  limits: { alerts: number; source: number };
  /** Channels where the bot can't post them. */
  blockedChannels: string[];
}

/** POST /servers/:id/social-alerts: what's typed is looked up, and its messages start as the defaults. */
export interface SocialAlertCreateInput {
  platform: AlertPlatform;
  /** A YouTube channel's handle or link, a Twitch or Kick name, a Bluesky handle, an artist's or a podcast's name or Apple link, or a feed's address. */
  source: string;
  channelId: string;
}

export interface SocialAlertCreateAnswer {
  id: string;
}

export interface SocialAlertSettings {
  enabled: boolean;
  channelId: string;
  /** The role {alert.role} pings. */
  roleId: string | null;
  /** Only for YouTube and Twitch, else always all. */
  posts: AlertPosts;
  /** What it posts. Mentions in its texts are written by name, like #rules. */
  message: SlotContent;
  /** What it posts when a stream starts, for YouTube and Twitch, else null. */
  liveMessage: SlotContent | null;
}

/** GET and PUT /servers/:id/social-alerts/:alert. DELETE deletes it. */
export interface SocialAlertAnswer {
  id: string;
  /** Like the list names it, "YouTube: Pallet Town". */
  shownName: string;
  platform: AlertPlatform;
  label: string;
  link: string;
  settings: SocialAlertSettings;
  version: string;
  /** What each placeholder of each message is filled with, for the newest video, post or stream of what it follows. */
  placeholders: { message: Record<string, PlaceholderAnswer>; live: Record<string, PlaceholderAnswer> | null };
  customMessages: CustomMessageInfo[];
  now: number;
  defaults: { message: SlotMessageDefaults; live: SlotMessageDefaults | null };
  blockedChannels: string[];
}

export interface SocialAlertSaveInput {
  settings: SocialAlertSettings;
  version: string;
}

/** Why something wasn't done. */
export type ApiErrorCode =
  | 'unauthorized'
  /** They can't moderate members, which a server's cases need. */
  | 'notModerator'
  /** They can't manage roles, which changing the roles of members needs. */
  | 'notRoleManager'
  /** A role is already being given to or taken from many members of the server. */
  | 'roleJobRunning'
  /** Discord didn't send the server's members. */
  | 'membersNotLoaded'
  /** There's nobody a role could be given to or taken from, or picked. */
  | 'nobody'
  /** A case can't be changed by them, or not anymore: its answer says why. */
  | 'caseIssue'
  /** A timeout or ban isn't on anymore, so its end can't be changed. */
  | 'notRunning'
  /** Only the dashboard: their login is from before it could change who may use commands, or Discord doesn't take it anymore. */
  | 'loginAgain'
  /** Only the dashboard: Discord didn't let them change who may use a command, as they lack a permission it needs. */
  | 'discordRefused'
  /** There's no such server, or the bot isn't on it. */
  | 'notFound'
  /** They aren't allowed to manage the server. */
  | 'forbidden'
  /** They're on the bot's blacklist, so they can only see, download and delete what's stored about them. */
  | 'blacklisted'
  /** Nobody on Discord has the ID that should go on the blacklist. */
  | 'unknownUser'
  /** The bot itself, its developers and their server can't go on the blacklist. */
  | 'ownBlacklist'
  /** They sent as many bug reports and feature requests as they can in a day. */
  | 'feedbackLimit'
  /** Discord couldn't be asked, or the server has an outage. */
  | 'unavailable'
  /** Something that isn't what the page sends. */
  | 'invalid'
  /** It was changed somewhere else since it was loaded. */
  | 'outdated'
  | 'tooFast'
  /** There are already as many as there can be. */
  | 'limit'
  /** The thing that's changed was deleted in the meantime. */
  | 'gone'
  /** A message link doesn't lead to a message of the server. */
  | 'messageLink'
  /** The bot isn't allowed to use reactions on a message. */
  | 'reactions'
  /** A message already has a role menu. */
  | 'taken'
  /** Another tag of the server has that name. */
  | 'tagTaken'
  /** The bot has a command with the tag's name, so the tag can't have one too. */
  | 'tagCommandTaken'
  /** Discord didn't take a tag's command. */
  | 'tagCommandFailed'
  /** Another server's leaderboards have that address, or the website needs it. */
  | 'addressTaken'
  /** What a new social alert should follow couldn't be found. */
  | 'alertSource'
  /** The server has an alert for that already. */
  | 'alertTaken'
  /** A message has no room for a menu's reactions. */
  | 'noRoom'
  | 'noChannel'
  /** The channel is gone, or the bot can't post there. */
  | 'channel'
  /** A role can't be given by the bot, or they can't hand it out. */
  | 'role'
  /** A button shows a message that's gone or isn't posted yet. */
  | 'message'
  /** A link or picture isn't one. */
  | 'link'
  /** A button's emoji isn't one, or is one of another server. */
  | 'emoji'
  /** Discord wouldn't take the message: it's empty, or has too much text or too many parts. */
  | 'empty'
  | 'tooLong'
  | 'tooMany'
  /** An uploaded picture is gone. */
  | 'upload'
  /** An uploaded file isn't a picture Discord shows. */
  | 'notPicture'
  /** Too many uploaded pictures, or too big ones. */
  | 'uploads'
  | 'postFailed'
  /** A giveaway draft's planned end has passed, so it can't be started. */
  | 'endPassed'
  /** The feature is turned off, which it has to be on for. */
  | 'featureOff'
  /** Discord says the bot's avatar or banner was changed too recently. */
  | 'lookTooSoon'
  /** Discord didn't take a picture or text of the bot's look. */
  | 'lookRefused'
  /** The bot is missing the Change Nickname permission, which changing its own nickname needs. */
  | 'nicknamePermission'
  | 'failed';

export interface ApiErrorAnswer {
  error: ApiErrorCode;
}

/** The groups logs are sorted into, and what's in them. */
export type LogGroup = 'messages' | 'members' | 'moderation' | 'server' | 'voice' | 'giveaways';
export type LogEvent =
  | 'messageEdited'
  | 'messageDeleted'
  | 'messagesBulkDeleted'
  | 'memberJoined'
  | 'memberLeft'
  | 'memberNickname'
  | 'memberRoles'
  | 'memberProfile'
  | 'memberBanned'
  | 'memberUnbanned'
  | 'memberKicked'
  | 'memberTimedOut'
  | 'channels'
  | 'roles'
  | 'server'
  | 'emojis'
  | 'threads'
  | 'invites'
  | 'voiceJoined'
  | 'voiceLeft'
  | 'voiceMoved'
  | 'giveawayStarted'
  | 'giveawayEnded'
  | 'giveawayRerolled'
  | 'giveawayCancelled'
  | 'giveawayDeleted'
  | 'giveawayRulesChanged';

export interface LogSettings {
  enabled: boolean;
  /** Where groups without a channel of their own are logged. Null leaves them out. */
  defaultChannelId: string | null;
  /** Null uses the default one. */
  channels: Record<LogGroup, string | null>;
  /** Groups that aren't logged, even with a default channel. */
  disabledGroups: LogGroup[];
  disabledEvents: LogEvent[];
  /** Channels and categories. */
  ignoredChannels: string[];
  ignoredRoles: string[];
}

/** GET and PUT /servers/:id/logs. */
export interface LogsAnswer {
  settings: LogSettings;
  version: string;
  /** How many channels and roles can be ignored. */
  limit: number;
  /** Channels where the bot is missing a permission it needs for logs. */
  blockedChannels: string[];
}

export interface LogsSaveInput {
  settings: LogSettings;
  version: string;
}

export interface StarboardSettings {
  enabled: boolean;
  /** Nothing is posted without one. */
  channelId: string | null;
  /** A standard one, or one of the server's written in full. */
  emoji: string;
  /** How many stars it takes. */
  threshold: number;
  /** Channels and categories. */
  ignoredChannels: string[];
}

/** GET and PUT /servers/:id/starboard. */
export interface StarboardAnswer {
  settings: StarboardSettings;
  version: string;
  limits: { threshold: number; ignored: number };
  /** Channels where the bot is missing a permission it needs for the starboard. */
  blockedChannels: string[];
}

export interface StarboardSaveInput {
  settings: StarboardSettings;
  version: string;
}

/** The bot's own look on a server. Each part left empty, or on `global`, wears the bot's global one. */
export interface BotLookSettings {
  nickname: string | null;
  bio: string | null;
  /** `own` keeps the server's own picture, an upload replaces it, and `global` takes it off. */
  avatar: BotLookPictureChoice;
  banner: BotLookPictureChoice;
}

export type BotLookPictureChoice = 'global' | 'own' | { upload: string };

/** GET and PUT /servers/:id/bot-look. */
export interface BotLookAnswer {
  /** Pictures are `own` or `global` here, as the page gets them. */
  settings: BotLookSettings;
  version: string;
  /** The server's own pictures, where it has them. */
  pictures: { avatar: string | null; banner: string | null };
  /** What's worn where the server has nothing of its own: the bot's display name, pictures and About Me everywhere else, and its username. */
  global: { name: string; username: string; avatar: string; banner: string | null; bio: string | null };
  limits: { nickname: number; bio: number; picture: number };
  /** Whether the bot may change its own nickname, which needs a permission. */
  canChangeNickname: boolean;
}

export interface BotLookSaveInput {
  settings: BotLookSettings;
  version: string;
}

export interface ModmailSettings {
  enabled: boolean;
  /** The staff's channel. Nobody can write without one. */
  channelId: string | null;
  /** Whether members see who of the staff answered them. */
  showNames: boolean;
  pingRoles: string[];
  /** Null is the default. */
  greeting: string | null;
  logChannelId: string | null;
  /** Null never closes inactive conversations. */
  autoCloseHours: number | null;
  rating: boolean;
}

/** GET and PUT /servers/:id/modmail. */
export interface ModmailAnswer {
  settings: ModmailSettings;
  version: string;
  /** How many roles can be pinged, the most characters of the greeting, and the hours there are to pick from. */
  limits: { pingRoles: number; greeting: number; closeHours: number[] };
  /** In the server's language. */
  defaultGreeting: string;
  /** Channels everyone can see, where what members write to the staff can't be posted. */
  publicChannels: string[];
  /** Channels where the bot is missing a permission it needs, for the staff's channel and for the log channel. */
  blockedChannels: string[];
  blockedLogChannels: string[];
}

export interface ModmailSaveInput {
  settings: ModmailSettings;
  version: string;
}

export interface SuggestionSettings {
  enabled: boolean;
  /** Nothing can be suggested without one. */
  channelId: string | null;
  threads: boolean;
  anonymous: boolean;
  dmAuthor: boolean;
  staffRoles: string[];
  /** How many suggestions a member can make within the hours, or null for no limit. */
  limitCount: number | null;
  limitHours: number;
}

/** GET and PUT /servers/:id/suggestions. */
export interface SuggestionsAnswer {
  settings: SuggestionSettings;
  version: string;
  /** How many staff roles there can be, and the limits and time frames there are to pick from. */
  limits: { staffRoles: number; counts: number[]; hours: number[] };
  /** Channels where the bot is missing a permission it needs for suggestions. */
  blockedChannels: string[];
  /** Channels where it can't start threads and talk in them. */
  noThreadChannels: string[];
}

export type SuggestionStatus = 'pending' | 'approved' | 'planned' | 'implemented' | 'denied';

/** A suggestion in the list. Times are in milliseconds. */
export interface SuggestionSummary {
  id: string;
  /** Counted per server, like #12. */
  number: number;
  text: string;
  status: SuggestionStatus;
  authorId: string;
  /** Posted without the author's name, which only staff see, like here. */
  anonymous: boolean;
  createdAt: number;
  votes: { up: number; down: number };
}

/** GET /servers/:id/suggestion-list?status=&page=: a page of the server's suggestions, newest first. */
export interface SuggestionListAnswer {
  suggestions: SuggestionSummary[];
  /** The status listed, or null for all of them. */
  status: SuggestionStatus | null;
  /** How many have each status, for the filter. */
  counts: Record<SuggestionStatus, number>;
  /** How many the filter finds, and the page shown of all pages, counted from 1. */
  total: number;
  page: number;
  pages: number;
  /** The statuses in the order they're shown in. */
  statuses: SuggestionStatus[];
  /** The authors, by name. */
  people: ServerMember[];
}

/** Who or where a command permission is about: a role, a member or a channel, like in Discord's settings. */
export type CommandTargetType = 'role' | 'user' | 'channel';

/** A command's permission for a role, member or channel: allowed or not. */
export interface CommandOverwrite {
  id: string;
  type: CommandTargetType;
  allow: boolean;
}

/** GET /servers/:id/member-search: the members whose names start with the text, or whose ID it is. */
export interface MemberSearchAnswer {
  members: CasePerson[];
}

/** One of the bot's commands, as Discord lists it in the server's settings. */
export interface CommandInfo {
  id: string;
  name: string;
  /** A slash command, or a menu on members or messages. */
  kind: 'slash' | 'user' | 'message';
  description: string;
  /** The permissions it needs unless a role, member or channel says otherwise, null for everyone, empty for admins only. */
  defaultPermissions: string[] | null;
}

/** GET /servers/:id/commands: the bot's commands and who may use them on the server, like Server Settings > Integrations in Discord. */
export interface CommandsAnswer {
  /** The ID that stands for all commands, whose permissions apply to every command without its own. */
  applicationId: string;
  /** The IDs that stand for everyone, which is the server's own, and for all channels. */
  everyoneId: string;
  allChannelsId: string;
  commands: CommandInfo[];
  /** The permissions of each command, by its ID or the application's, leaving out those without any. */
  overwrites: Record<string, CommandOverwrite[]>;
  /** The members the permissions are about. */
  people: CasePerson[];
  /** Whether whoever asks can manage roles, which Discord needs to change command permissions. */
  canManageRoles: boolean;
  /** The most permissions a command can have. */
  limit: number;
}

export type CaseType = 'warn' | 'timeout' | 'untimeout' | 'kick' | 'ban' | 'unban';

/** Someone a case or command permission is about, or who made a case, with whether they're still on the server. */
export interface CasePerson extends ServerMember {
  username: string;
  avatar: string;
  isMember: boolean;
}

/**
 * Why a case can't be changed, deleted or ended by whoever looks at it, like in Discord: it's about them (`ownCase`), they or the bot
 * lack a permission (`noPermission`, `missing`), the member is above them or the bot (`aboveYou`, `aboveMe`), admins can't be timed out
 * (`admin`), they left (`notMember`), or Discord couldn't be asked (`memberUnknown`, `banUnknown`).
 */
export type CaseIssue =
  | { kind: 'self' | 'bot' | 'owner' | 'ownCase' | 'memberUnknown' | 'banUnknown' | 'notMember' | 'aboveYou' | 'aboveMe' | 'admin' }
  | { kind: 'missing' | 'noPermission'; permission: string };

export interface CaseSummary {
  id: string;
  /** Counted per server, like case 12. */
  number: number;
  type: CaseType;
  userId: string;
  /** Null when Discord's audit log didn't say. */
  moderatorId: string | null;
  reason: string | null;
  createdAt: number;
  /** When a timeout or temporary ban runs out, or null for ones that don't. */
  expiresAt: number | null;
  /** When it was ended before it ran out, like by an unban. */
  endedAt: number | null;
}

/** GET /servers/:id/cases?type=&search=&page=: a page of the server's cases, newest first, for those who can moderate members. */
export interface CaseListAnswer {
  cases: CaseSummary[];
  /** The type listed, or null for all of them. */
  type: CaseType | null;
  /** The member searched for, by ID or name, or empty for everyone. */
  search: string;
  /** How many of each type the search finds, for the filter. */
  counts: Record<CaseType, number>;
  /** How many the filter finds, and the page shown of all pages, counted from 1. */
  total: number;
  page: number;
  pages: number;
  /** The types in the order they're shown in. */
  types: CaseType[];
  people: CasePerson[];
}

/** GET /servers/:id/cases/:caseId: a case with what's related to it, and what whoever asks may do with it. */
export interface CaseAnswer extends CaseSummary {
  /** The case that ended this one, and the ones this one ended. */
  related: (CaseSummary & { endedThis: boolean })[];
  /** Why they can't change its reason or delete it, or null if they can. */
  changeIssue: CaseIssue | null;
  /** Why they can't delete it, past `changeIssue`: deleting a temporary ban that's on makes it one for good, which needs Ban Members. */
  deleteIssue: CaseIssue | null;
  /** Whether it's a timeout or ban that's still on, so its end can be changed or it can be ended now. */
  isRunning: boolean;
  /** Whether it's a temporary ban that's still on, which deleting makes one for good. */
  isRunningTempBan: boolean;
  /** The longest a timeout or ban can run from now, in days. */
  maxDays: number;
  limits: { reason: number };
  people: CasePerson[];
}

/** PUT /servers/:id/cases/:caseId: its new reason, or null to take it away. */
export interface CaseReasonInput {
  reason: string | null;
}

/** PUT /servers/:id/cases/:caseId/end: when a running timeout or ban ends now, or null to make a ban one for good. */
export interface CaseEndInput {
  expiresAt: number | null;
}

/** POST /servers/:id/cases/:caseId/lift: end a running timeout or ban right away, as a case of its own, with why. */
export interface CaseLiftInput {
  reason: string | null;
}

/** What changing a case's end or ending it says, besides the case: whether it was over already, so only its case ended. */
export interface CaseLiftAnswer {
  case: CaseAnswer;
  alreadyOver: boolean;
}

/** DELETE /servers/:id/suggestion-list?status=&post=keep: how many were deleted. */
export interface SuggestionsDeletedAnswer {
  deleted: number;
}

/** GET and PUT /servers/:id/suggestions/:suggestion. */
export interface SuggestionAnswer extends SuggestionSummary {
  reason: string | null;
  /** Who gave it its status and when, or null while it's pending. */
  statusById: string | null;
  statusAt: number | null;
  channelId: string;
  /** A link to its post, or null when it's gone. */
  url: string | null;
  threadId: string | null;
  statuses: SuggestionStatus[];
  limits: { reason: number };
  /** The author and who gave it its status, by name. */
  people: ServerMember[];
}

/** PUT /servers/:id/suggestions/:suggestion. */
export interface SuggestionStatusInput {
  status: SuggestionStatus;
  reason: string | null;
}

export interface SuggestionsSaveInput {
  settings: SuggestionSettings;
  version: string;
}

/** The announcement of a birthday. */
export interface BirthdayMessage {
  content: SlotContent;
  /** What {age.text} says, which is left out for someone who doesn't show their age. Null is the default. */
  ageLine: string | null;
}

export interface BirthdaySettings extends BirthdayMessage {
  enabled: boolean;
  /** Nothing is announced without one. */
  channelId: string | null;
  /** The role members have on their birthday. */
  roleId: string | null;
}

/** GET and PUT /servers/:id/birthdays. */
export interface BirthdaysAnswer {
  settings: BirthdaySettings;
  version: string;
  /** What each placeholder is filled with on the birthday of whoever asks, by its name. */
  placeholders: Record<string, PlaceholderAnswer>;
  customMessages: CustomMessageInfo[];
  /** When the placeholders were filled, in milliseconds. */
  now: number;
  defaults: SlotMessageDefaults & { ageLine: string };
  cards: CardsAnswer<'birthday'>;
  /** How long the line about the age can be. */
  limits: { line: number };
  /** Channels where the bot is missing a permission it needs for the announcement. */
  blockedChannels: string[];
}

export interface BirthdaysSaveInput {
  settings: BirthdaySettings;
  version: string;
}

/** A voice channel that gives whoever joins it one of their own. */
export interface TempVoiceCreatorSettings {
  /** Made up by the page for a new one. */
  id: string;
  enabled: boolean;
  channelId: string;
  /** Where the new channels go. Null for the same category as the join channel. */
  categoryId: string | null;
  /** What the names of the new channels start with. */
  prefix: string;
}

export interface TempVoicePageSettings {
  enabled: boolean;
  creators: TempVoiceCreatorSettings[];
}

/** A channel's sticky message. Mentions are written by name. */
export interface StickySettings {
  channelId: string;
  text: string;
}

export interface StickyPageSettings {
  /** Whether they stay at the bottom of their channels. Turned off, they're taken out of the channels but kept. */
  enabled: boolean;
  /** The oldest first. */
  stickies: StickySettings[];
}

/** GET and PUT /servers/:id/sticky-messages. */
export interface StickyAnswer {
  settings: StickyPageSettings;
  version: string;
  limits: { stickies: number; text: number };
  /** Channels the bot isn't allowed to post in. */
  blockedChannels: string[];
  /** What's above each sticky message when it's posted, in the server's language. */
  label: string;
  /** When it was answered, in milliseconds, which the previews show as their time. */
  now: number;
}

export interface StickySaveInput {
  settings: StickyPageSettings;
  version: string;
}

/** GET and PUT /servers/:id/temporary-voice. */
export interface TempVoiceAnswer {
  settings: TempVoicePageSettings;
  version: string;
  limits: { creators: number; prefix: number };
  /** Voice channels the bot isn't allowed to move people out of. */
  blockedChannels: string[];
  /** People's own voice channels, which can't be join channels. */
  temporaryChannels: string[];
  /** Categories the bot isn't allowed to make voice channels in. */
  blockedCategories: string[];
  /** Whether it may make them outside of any category. */
  canUseServer: boolean;
}

export interface TempVoiceSaveInput {
  settings: TempVoicePageSettings;
  version: string;
}

/** Where a giveaway is: set up but not started, running, or over. */
export type GiveawayStatus = 'draft' | 'active' | 'ended' | 'cancelled';

/** A giveaway in the list. */
export interface GiveawaySummary {
  id: string;
  /** Counted per server once it starts, or null for a draft. */
  number: number | null;
  prize: string;
  status: GiveawayStatus;
  channelId: string;
  /** When it ends or ended, in milliseconds. A draft's planned end, or null for a draft that counts its duration from the start. */
  endsAt: number | null;
  endedAt: number | null;
  participants: number;
  winnerCount: number;
}

/** GET and PUT /servers/:id/giveaways. */
export interface GiveawaysAnswer {
  settings: GiveawaysSettings;
  /** Drafts and running ones, then the ended ones, newest first. */
  giveaways: GiveawaySummary[];
  /** How many ended ones there are, of which the newest are listed. */
  endedTotal: number;
  limits: {
    drafts: number;
    active: number;
    prize: number;
    winners: number;
    /** How long one can run at least and at most, in minutes. */
    duration: { min: number; max: number };
  };
  /** The channels a giveaway could be posted in, if the bot wasn't missing a permission there. */
  blockedChannels: string[];
}

export interface GiveawaysSettings {
  enabled: boolean;
}

/** POST /servers/:id/giveaways: a new draft, with what it can't be without. It's posted in a channel, or on a message that's already there, which people react to with the emoji to enter. */
export type GiveawayCreateInput = {
  prize: string;
  winnerCount: number;
  durationMinutes: number;
  /** A planned end in milliseconds, which starting keeps, instead of counting the duration from the start. */
  endsAt?: number | null;
} & ({ channelId: string } | { messageLink: string; emoji: string });

export interface GiveawayCreateAnswer {
  id: string;
}

/** A role that gives more chances to win. */
export interface GiveawayBonusRole {
  roleId: string;
  /** The extra entries it gives. */
  bonus: number;
}

/** A prize for some of the first places, like 1x Shiny Charizard. */
export interface GiveawayPlacePrize {
  name: string;
  count: number;
}

/** What can be changed of a draft or running giveaway. */
export interface GiveawaySettings {
  prize: string;
  description: string | null;
  /** Who it's from as the post says it, or null for whoever set it up. */
  host: string | null;
  winnerCount: number;
  /** How long it runs once started, unless a draft has a planned end. Only changes for a draft. */
  durationMinutes: number;
  /** When it ends, in milliseconds. A draft can have a planned end, which starting keeps, or null to end its duration after the start. */
  endsAt: number | null;
  /** Where it's posted, and who's pinged when it starts. Only change for a draft. */
  channelId: string;
  pingRoleId: string | null;
  requiredRoleIds: string[];
  /** Whether all the required roles are needed, or any one. */
  requireAllRoles: boolean;
  blockedRoleIds: string[];
  minLevel: number | null;
  minMemberMinutes: number | null;
  minAccountMinutes: number | null;
  bonusRoles: GiveawayBonusRole[];
  placePrizes: GiveawayPlacePrize[];
  /** How long winners have to claim their prize, or null when they don't have to. */
  claimMinutes: number | null;
  winnerRoleId: string | null;
  dmWinners: boolean;
  /**
   * The emoji people react with to enter, for a giveaway on a message that's already there, or null for one with its own post. Can only
   * change for a draft, and only to another emoji, as a draft stays the kind it is.
   */
  reactionEmoji: string | null;
}

/** Someone who won, who was replaced if they didn't claim in time or were rerolled. */
export interface GiveawayWinnerInfo {
  /** Null for someone who deleted their data. */
  userId: string | null;
  prize: string;
  /** Whether they claimed it, or null when they don't have to. */
  claimed: boolean | null;
}

/** Why a giveaway can't be posted where it's set to. */
/** messageGone: the message a reaction giveaway is on was deleted, or its channel was. */
export type GiveawayProblem = 'channelGone' | 'messageGone' | 'permissions';

/** GET and PUT /servers/:id/giveaways/:giveaway, and what its actions answer with. */
export interface GiveawayAnswer {
  id: string;
  number: number | null;
  status: GiveawayStatus;
  /** As saved. For an ended one only shown, as it can't change anymore. */
  settings: GiveawaySettings;
  version: string;
  /** Its post as Discord shows it, as saved. */
  post: MessageContent;
  problem: GiveawayProblem | null;
  /** A link to its post, or null while there's none. */
  url: string | null;
  participants: number;
  /** Who won, once it ended, without the ones who were replaced. */
  winners: GiveawayWinnerInfo[];
  /** The people its post and winners mention, by name. */
  people: ServerMember[];
  isFeatureOn: boolean;
  /** Whether leveling is on, as only then a level can be asked for. */
  isLevelingOn: boolean;
  blockedChannels: string[];
  /** When it was loaded, which a draft's post is shown as if it started at. */
  now: number;
  limits: {
    prize: number;
    description: number;
    host: number;
    winners: number;
    duration: { min: number; max: number };
    claim: { min: number; max: number };
    /** How long someone has to be on the server or their account be old at most, in minutes. */
    age: number;
    level: number;
    roles: number;
    bonus: number;
    placePrizes: number;
    placePrize: number;
  };
}

export interface GiveawaySaveInput {
  settings: GiveawaySettings;
  version: string;
}

/** The games friend codes are saved for, in the order they're shown. */
export type FriendCodeGameName = 'nintendoSwitch' | 'pokemonGo' | 'pokemonSleep' | 'tcgPocket';
export type ReminderRepeatName = 'daily' | 'weekly' | 'monthly' | 'yearly';

/** One of their reminders. */
export interface MyReminder {
  id: string;
  text: string;
  /** When it goes off next. */
  dueAt: number;
  repeat: ReminderRepeatName | null;
  /** The timezone it keeps the time on the clock in, when it repeats. */
  timezone: string;
  delivery: 'dm' | 'channel';
  /** The channel it goes to, for one set in a channel. Null when the bot can't see it anymore, then it goes to their DMs. */
  place: { server: string; channel: string } | null;
}

/** A reminder as the page sends it: the date and time on the clock in their timezone. */
export interface MyReminderInput {
  text: string;
  /** Like `2026-12-24`. */
  date: string;
  /** Like `18:30`. */
  time: string;
  repeat: ReminderRepeatName | null;
  /** Only one that's already set in a channel can stay there. New ones go to their DMs. */
  delivery: 'dm' | 'channel';
  /** Their browser's timezone, for a first reminder before they picked one, which becomes theirs then. */
  timezone?: string;
}

export interface MyBirthday {
  /** Like `2000-05-01`. */
  date: string;
  /** Null for UTC. */
  timezone: string | null;
  showAge: boolean;
  /** Announced in every server they share with the bot that announces birthdays, or only in the ones picked. */
  everywhere: boolean;
  serverIds: string[];
}

/** A server they share with the bot. */
export interface MyServer {
  id: string;
  name: string;
  icon: string | null;
}

/** A message that mentioned them while they're away. */
export interface MyAfkMention {
  id: string;
  /** Who mentioned them, by name, or null when the bot doesn't know them. */
  author: string | null;
  server: string | null;
  channel: string | null;
  url: string;
  at: number;
}

/** Everything about whoever is logged in that isn't tied to a server. */
export interface MeAnswer {
  reminders: MyReminder[];
  /** The timezone new reminders are set in. Null until they pick one, which is UTC. */
  timezone: string | null;
  birthday: MyBirthday | null;
  /** The servers they share with the bot, which their birthday can be announced in. */
  servers: MyServer[];
  /** Their codes, the way the games show them. */
  friendCodes: Record<FriendCodeGameName, string | null>;
  afk: { since: number; reason: string | null; mentions: MyAfkMention[] } | null;
  hiddenOnWebsite: boolean;
  /** How many bug reports and feature requests they sent, and how many of them aren't done or declined. */
  feedback: { total: number; open: number };
  limits: {
    reminders: number;
    reminderText: number;
    /** How far ahead a reminder can be. */
    yearsAhead: number;
    afkReason: number;
    /** A made-up code per game, the way it's typed. */
    friendCodeExamples: Record<FriendCodeGameName, string>;
  };
}

/** How far back a server's activity goes: the last day or 3 days by the hour, or the last 7 or 30 days by the day. */
export type ActivityRange = 'day' | 'threeDays' | 'week' | 'month';
export type ActivitySort = 'xp' | 'messages' | 'counted' | 'voice';

/** What was done: messages, how many of them earned XP, the minutes in voice that earned XP, and the XP from both. */
export interface ActivityTotals {
  messages: number;
  counted: number;
  voice: number;
  xp: number;
}

/** Whether a message earned XP, or why not: on cooldown, or by a channel or role that's ignored. */
export type MessageResult = 'counted' | 'cooldown' | 'channel' | 'role';
/** What became of messages. From before single ones are kept, it isn't known what they were ignored by. */
export type ActivityResults = Record<MessageResult | 'ignored', number>;

/** What was done over a time. Hours and days are in UTC, days are written like `2026-12-22`. */
export interface ActivityTime {
  /** The range that was asked for, or null for days that were picked. */
  range: ActivityRange | null;
  ranges: ActivityRange[];
  first: string;
  last: string;
  today: string;
  /** Whether the last stretch is still going on. */
  isUpToNow: boolean;
  /** How long each stretch is. */
  stretch: 'hour' | 'day';
  /** Each stretch of the time, oldest first. */
  stretches: (ActivityTotals & { start: number })[];
  totals: ActivityTotals;
  results: ActivityResults;
  /** The first day that was noted, in milliseconds, or null before then. */
  since: number | null;
  /** Whether there's XP from before then, which is on the first day of its week or month. By the hour, there's none of it. */
  hasEarlierXp: boolean;
}

/**
 * GET /servers/:id/leveling-activity?range=&from=&to=&sort=&search=&page=: what members did over a time, a page of who did the most.
 * With `from` and `to`, it's the time from one day through another in place of a range.
 */
export interface ActivityAnswer extends ActivityTime {
  sort: ActivitySort;
  search: string;
  /** With their place among everyone, also in a search. */
  members: (ActivityTotals & { userId: string; rank: number })[];
  /** How many members did anything, or of those found. */
  total: number;
  page: number;
  pages: number;
  people: CasePerson[];
}

/** GET /servers/:id/leveling-activity/:userId?range=&from=&to=&result=&page=&voicePage=: what someone did over a time, message by message. */
export interface MemberActivityAnswer extends ActivityTime {
  userId: string;
  /** Who it is, or null when Discord doesn't know them anymore. */
  person: CasePerson | null;
  /** Their place by XP among everyone who did anything, or null when they did nothing. */
  rank: number | null;
  ranked: number;
  /** Newest first. What they say isn't known. */
  messages: {
    list: { messageId: string; channelId: string; sentAt: number; result: MessageResult; xp: number }[];
    /** The result they were narrowed down to, or null for all. */
    result: MessageResult | null;
    counts: Record<MessageResult, number>;
    total: number;
    page: number;
    pages: number;
  };
  /** Newest first, with why a stretch earned no XP. */
  voice: {
    list: { channelId: string; from: number; to: number; minutes: number; result: VoiceResult; xp: number }[];
    total: number;
    page: number;
    pages: number;
  };
  /** The channels and threads of the lists that are still there. */
  channels: { id: string; name: string }[];
  /** For how many days single messages and time in voice are kept. */
  keptDays: number;
}

/** Whether time in voice earned XP, or why not. */
export type VoiceResult = 'counted' | 'channel' | 'role' | 'alone' | 'deafened' | 'afk';

/** How far back insights go: the last day or week by the hour, or the last month, quarter or year by the day. */
export type InsightsRange = 'day' | 'week' | 'month' | 'quarter' | 'year';

/** What's counted, added up: commands, the bot's buttons, menus and popups, members' messages, and members joining and leaving. */
export interface UsageTotals {
  commands: number;
  components: number;
  messages: number;
  joins: number;
  leaves: number;
}

/** One hour or day of a range, from when it starts, in milliseconds. */
export interface UsageStretch extends UsageTotals {
  start: number;
}

/** Something used, with how often: a command, a feature, a member, a channel or a server, by its name or ID. */
export interface UsageRank {
  name: string;
  count: number;
}

/** GET /servers/:id/insights?range=: how much a server used the bot over a range, and what and who most. */
export interface InsightsAnswer {
  range: InsightsRange;
  ranges: InsightsRange[];
  /** How long each stretch is. Hours and days are in UTC. */
  stretch: 'hour' | 'day';
  /** Each stretch of the range, oldest first, the last one still going on. */
  stretches: UsageStretch[];
  totals: UsageTotals;
  /** The range before it, as long, to compare with. */
  previous: UsageTotals;
  /** When anything was first counted, in milliseconds, or null before then. Nothing was counted before the bot began to. */
  since: number | null;
  now: number;
  /** Commands with their subcommands, like `giveaway start`. */
  commands: UsageRank[];
  /** What buttons, menus and popups belong to, like `giveaway`, which is what the dashboard names them by. */
  features: UsageRank[];
  /** Members by ID, with how often they used commands, buttons, menus and popups. */
  members: UsageRank[];
  /** Channels by ID, with how many messages members wrote there. */
  channels: UsageRank[];
  people: ServerMember[];
}

/** GET /admin/usage?range=: the same for every server together, with the servers that used the bot most. */
export interface AdminUsageAnswer extends Omit<InsightsAnswer, 'members' | 'channels' | 'people'> {
  /** Servers by ID, with how often their members used commands, buttons, menus and popups. `@me` is direct messages. */
  servers: (UsageRank & { serverName: string | null })[];
}

/** What of everyone's usage the website shows: only what's done with the bot, not what happens on servers, like messages and joins. */
export type PublicUsageTotals = Pick<UsageTotals, 'commands' | 'components'>;

/** GET /status/insights?range=: how much the bot was used on every server together, for everyone, so without any servers or members. */
export interface PublicInsightsAnswer extends Omit<AdminUsageAnswer, 'servers' | 'stretches' | 'totals' | 'previous'> {
  stretches: (PublicUsageTotals & { start: number })[];
  totals: PublicUsageTotals;
  previous: PublicUsageTotals;
  /** Since it began counting. */
  allTime: PublicUsageTotals;
}

/** How much the bot was used since it began counting, for the home page. */
export interface PublicUsageAnswer {
  total: { commands: number; interactions: number };
  /** When counting began, in milliseconds, or null before then. */
  since: number | null;
}

/**
 * A value in a server's history, with names of channels, roles and people as they were then: nothing, a switch, a number, a text, a
 * channel, role or person, a list of them, how many there were of things too big to show, like rewards, or something else, like a message.
 */
export type ChangeValue =
  | { kind: 'none' }
  | { kind: 'bool'; value: boolean }
  | { kind: 'number'; value: number }
  | { kind: 'text'; value: string }
  | { kind: 'channel' | 'role' | 'user'; id: string; name: string | null }
  | { kind: 'list'; items: ChangeValue[] }
  | { kind: 'count'; value: number }
  | { kind: 'other' };

/** A setting that was changed, by its place in the settings, like channels.joins, with its name where the bot knows it. */
export interface ChangeField {
  key: string;
  label: { en: string; de: string } | null;
  before: ChangeValue;
  after: ChangeValue;
}

export type ChangeAction = 'changed' | 'created' | 'deleted' | 'started' | 'ended' | 'cancelled' | 'rerolled' | 'posted';

export interface ChangeEntryInfo {
  id: string;
  userId: string;
  source: 'dashboard' | 'discord';
  /** The page or feature, like logs or role-menus. */
  area: string;
  action: ChangeAction;
  item: string | null;
  fields: ChangeField[];
  createdAt: number;
}

/** GET /servers/:id/history?area=&user=&page=: who changed what, newest first, for the last 90 days. */
export interface HistoryAnswer {
  entries: ChangeEntryInfo[];
  page: number;
  pages: number;
  area: string | null;
  userId: string | null;
  /** What the filters offer: the pages with changes, and the people who made them. */
  areas: string[];
  people: CasePerson[];
}

/** GET /servers/:id/overview: what staff could look at, for the top of the server's overview. */
export interface OverviewAnswer {
  /** Suggestions nobody gave a status yet. */
  pendingSuggestions: number;
  /** Open tickets nobody claimed yet, and the channel of the one waiting longest, to go to in Discord. */
  unclaimedTickets: number;
  oldestTicketChannelId: string | null;
  /** Giveaways that were set up but never started. */
  giveawayDrafts: number;
}

/** A server on the home page: one that's public in Discord's server discovery, so anyone can find it there already. */
export interface ShowcaseServer {
  name: string;
  /** Its icon's address, or null for none. */
  icon: string | null;
  members: number;
}

/** GET /status/home: what the home page shows of how much the bot is used, and the biggest public servers it's on. */
export interface HomeAnswer {
  servers: number;
  /** The members of all its servers added up, so someone on two servers counts twice. */
  members: number;
  usage: PublicUsageAnswer;
  showcase: ShowcaseServer[];
}

/** A role to give to or take from many members at once: everyone, humans, bots, members with another role, or members without any. */
export interface RoleChangeInput {
  action: 'give' | 'take';
  roleId: string;
  target: 'everyone' | 'humans' | 'bots' | 'role' | 'none';
  /** Only members who have this role too. Needed for members with a role. */
  withRoleId: string | null;
}

/** A change as it's made in the background, or how it went. */
export interface RoleJobInfo extends RoleChangeInput {
  id: string;
  /** Who started it, or null for someone who left. */
  startedBy: string | null;
  /** How many members it's about, how many it got to, and for how many of those it worked or didn't. */
  total: number;
  handled: number;
  changed: number;
  failed: number;
  status: 'running' | 'done' | 'cancelled' | 'stopped';
  /** Why it stopped by itself: the role is gone, it kept failing, or the bot can't change the role anymore. */
  stopReason: 'missing' | 'refused' | 'everyone' | 'managed' | 'dangerous' | 'noManageRoles' | 'tooHigh' | null;
}

/** GET /servers/:id/role-tools/job, and the answer to starting and cancelling one: the server's latest, if there was one. */
export interface RoleJobAnswer {
  job: RoleJobInfo | null;
}

/** GET /servers/:id/role-tools */
export interface RoleToolsAnswer extends RoleJobAnswer {
  /** Whether they can manage roles. Otherwise the rest is empty. */
  canUse: boolean;
  /** The roles that can be taken away, also ones with moderator permissions, which can't be given. */
  takeable: string[];
  limits: { picked: number };
}

/** POST /servers/:id/role-tools/count: how many members a change is about. */
export interface RoleCountAnswer {
  count: number;
}

/** POST /servers/:id/role-tools/cancel */
export interface RoleCancelInput {
  jobId: string;
}

/** POST /servers/:id/role-tools/random: pick from the members with a role, or from everyone, and give them one. */
export interface RolePickInput {
  fromRoleId: string | null;
  count: number;
  giveRoleId: string | null;
}

export interface RolePickAnswer {
  picked: CasePerson[];
  /** How many they were picked from. */
  candidates: number;
  /** The IDs of those the role couldn't be given to. */
  failed: string[];
}
