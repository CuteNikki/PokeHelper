import { SECOND } from 'utility/duration';

/** How long an answer waits for Discord. It only takes a few reactions a second, and the dashboard gives up after 10 seconds. */
const MESSAGE_WAIT = 5 * SECOND;

/** Wait for a change on Discord, like of a menu's message, but not longer than the answer can: it goes on either way. */
export const settle = async (change: Promise<unknown>) => Promise.race([change, Bun.sleep(MESSAGE_WAIT)]);
