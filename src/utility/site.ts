/** The bot's website, with its guides, policy, dashboard and leaderboards. A copy of the bot with its own sets SITE_URL. */
const SITE_URL = (process.env.SITE_URL ?? 'https://pokehelper.xyz').replace(/\/+$/, '');

export const PRIVACY_POLICY_URL = `${SITE_URL}/privacy`;
/** Where someone downloads their data on the website, which has no limit on its size. */
export const MY_DATA_URL = `${SITE_URL}/dashboard/me/privacy`;
/**
 * A server's leaderboards on the website, which are only there while the server has them turned on, by its ID or the short address it picked.
 * @param period What a round goes by in the address, or none for all-time.
 */
export const leaderboardUrl = (address: string, period?: string) =>
  `${SITE_URL}/leaderboard/${address}${period ? `?${new URLSearchParams({ period }).toString()}` : ''}`;
export const countingUrl = (address: string) => `${leaderboardUrl(address)}/counting`;

/** Where someone on the blacklist asks to be taken off it. */
export const APPEAL_URL = `${SITE_URL}/appeal`;
/** The page of a bug report or feature request, for the bot's developers, and for whoever wrote it. */
export const feedbackPageUrl = (id: string) => `${SITE_URL}/dashboard/admin/feedback/${id}`;
export const myFeedbackUrl = (id: string) => `${SITE_URL}/dashboard/me/feedback/${id}`;
/** The page of an entry of the blacklist, for the bot's developers. */
export const blacklistPageUrl = (entryId: string) => `${SITE_URL}/dashboard/admin/blacklist/${entryId}`;

/** The page of a server's dashboard where a role menu is set up. */
export const roleMenuPageUrl = (guildId: string, menuId: string) => `${SITE_URL}/dashboard/${guildId}/role-menus/${menuId}`;

/** The page of a server's dashboard where a ticket panel is set up, or one of its types. */
export const ticketPageUrl = (guildId: string, panelId: string, typeId?: string) =>
  `${SITE_URL}/dashboard/${guildId}/tickets/${panelId}${typeId ? `/${typeId}` : ''}`;

/** The page of a server's dashboard where a tag is built. */
export const tagPageUrl = (guildId: string, tagId: string) => `${SITE_URL}/dashboard/${guildId}/tags/${tagId}`;

/** The page of a social alert in its server's dashboard, where its messages are changed. */
export const alertPageUrl = (guildId: string, alertId: string) => `${SITE_URL}/dashboard/${guildId}/social-alerts/${alertId}`;

/** The page of a round of a server's leaderboard in the dashboard, where its announcement can be written. */
export const roundPageUrl = (guildId: string, roundId: string) => `${SITE_URL}/dashboard/${guildId}/leveling/rounds/${roundId}`;

/** The page of a server's dashboard where the welcome and leave messages are set up. */
export const welcomePageUrl = (guildId: string) => `${SITE_URL}/dashboard/${guildId}/welcome`;
