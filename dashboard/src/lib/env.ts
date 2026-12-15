import 'server-only';

/** The settings from the environment, read when they're needed, as a build has none. */

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} isn't set`);
  return value;
}

export const env = {
  get clientId() {
    return required('DISCORD_CLIENT_ID');
  },
  get clientSecret() {
    return required('DISCORD_CLIENT_SECRET');
  },
  /** Where the dashboard is reached, without a slash at the end. */
  get dashboardUrl() {
    return required('DASHBOARD_URL').replace(/\/+$/, '');
  },
  get botApiUrl() {
    return required('BOT_API_URL').replace(/\/+$/, '');
  },
  get botApiSecret() {
    return required('BOT_API_SECRET');
  },
  get sessionSecret() {
    return required('SESSION_SECRET');
  },
};
