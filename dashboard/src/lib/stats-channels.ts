import type { StatsKind } from 'bot/api';

/** What a stats channel can count, in the order they're offered, like in Discord. */
export const STATS_KINDS: StatsKind[] = ['members', 'humans', 'bots', 'boosts', 'role'];

/** Where the number goes in a name, and the role's name. */
export const COUNT_PLACEHOLDER = '{count}';
export const ROLE_PLACEHOLDER = '{role}';

/** The longest a channel's name can be. */
const MAX_NAME_LENGTH = 100;

/** A stats channel's name with its number and role filled in, like the bot names it. */
export const statsNameOf = (template: string, count: number, roleName: string | null, locale: string) =>
  template
    .replaceAll(COUNT_PLACEHOLDER, count.toLocaleString(locale))
    .replaceAll(ROLE_PLACEHOLDER, () => roleName ?? '')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
