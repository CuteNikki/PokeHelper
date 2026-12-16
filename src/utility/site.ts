/** The bot's website, with its guides, policy, dashboard and leaderboards. A copy of the bot with its own sets SITE_URL. */
const SITE_URL = (process.env.SITE_URL ?? 'https://pokehelper.xyz').replace(/\/+$/, '');

export const PRIVACY_POLICY_URL = `${SITE_URL}/privacy`;
/** A server's leaderboard on the website, which is only there while the server has it turned on. */
export const leaderboardUrl = (guildId: string) => `${SITE_URL}/leaderboard/${guildId}`;
