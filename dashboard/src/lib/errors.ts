import type { ApiErrorCode } from 'bot/api';

/** What went wrong, in words. */
export const ERRORS: Record<ApiErrorCode, string> = {
  unauthorized: "You aren't logged in anymore. Reload the page to log in again.",
  notFound: "The bot isn't on this server anymore.",
  forbidden: "You aren't allowed to manage this server anymore.",
  unavailable: "The bot can't be reached right now. Try again in a moment.",
  invalid: "The bot didn't understand that. Reload the page and try again.",
  outdated: 'Someone else changed these messages in the meantime. Reload the page to see their version.',
  tooFast: 'That was a lot at once. Try again in half a minute.',
  noChannel: 'Pick a channel first.',
  channel: "The bot can't post in that channel, or you can't write there.",
  role: "A button has a role that the bot or you can't give.",
  link: "A link or picture isn't a full link.",
  empty: 'The message is empty.',
  tooLong: "The text is longer than Discord's limit.",
  tooMany: 'The message has more parts than Discord allows.',
  postFailed: "Discord didn't take the message. Check its links and pictures.",
  failed: 'Something went wrong. Try again in a moment.',
};
