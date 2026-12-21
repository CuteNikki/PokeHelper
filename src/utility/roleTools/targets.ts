import { type Guild, type GuildMember, roleMention } from 'discord.js';

import type { Translate } from 'utility/i18next';

/** Whether a role is given or taken away. */
export const ROLE_ACTIONS = ['give', 'take'] as const;
export type RoleAction = (typeof ROLE_ACTIONS)[number];

/** Who a role can be given to or taken from. `role` are the members with another role, `none` those without any. */
export const ROLE_TARGETS = ['everyone', 'humans', 'bots', 'role', 'none'] as const;
export type RoleTarget = (typeof ROLE_TARGETS)[number];

/** What `/role give` and `/role take` were asked to do. */
export interface RoleChange {
  action: RoleAction;
  roleId: string;
  target: RoleTarget;
  /** Only members who have this role too. */
  withRoleId: string | null;
}

/** The start of the custom IDs of the role tools' buttons. */
export const ROLE_TOOLS_PREFIX = 'roletools:';
const NO_ROLE = '-';

/** The custom ID of the button that starts a change, which carries all of it, so it never stops working. */
export const startId = ({ action, roleId, target, withRoleId }: RoleChange) =>
  `${ROLE_TOOLS_PREFIX}start:${action}:${roleId}:${target}:${withRoleId ?? NO_ROLE}`;
/** Backs out of the question before it starts. */
export const BACK_OUT_ID = `${ROLE_TOOLS_PREFIX}back`;
export const cancelId = (jobId: string) => `${ROLE_TOOLS_PREFIX}cancel:${jobId}`;
export const refreshId = (jobId: string) => `${ROLE_TOOLS_PREFIX}refresh:${jobId}`;

/** What a button of the role tools does, or null if it isn't one. */
export type RoleToolsButton = { kind: 'start'; change: RoleChange } | { kind: 'back' } | { kind: 'cancel' | 'refresh'; jobId: string };

const SNOWFLAKE = /^\d{16,20}$/;
const oneOf = <T extends string>(values: readonly T[], value: string | undefined) => values.find((candidate) => candidate === value);

export function parseRoleToolsId(customId: string): RoleToolsButton | null {
  if (customId === BACK_OUT_ID) return { kind: 'back' };
  if (!customId.startsWith(ROLE_TOOLS_PREFIX)) return null;
  const [kind, ...rest] = customId.slice(ROLE_TOOLS_PREFIX.length).split(':');
  if (kind === 'cancel' || kind === 'refresh') return rest.length === 1 && rest[0] ? { kind, jobId: rest[0] } : null;
  if (kind !== 'start' || rest.length !== 4) return null;

  const [actionText, roleId = '', targetText, withText = ''] = rest;
  const action = oneOf(ROLE_ACTIONS, actionText);
  const target = oneOf(ROLE_TARGETS, targetText);
  if (!action || !target || !SNOWFLAKE.test(roleId) || (withText !== NO_ROLE && !SNOWFLAKE.test(withText))) return null;
  return { kind: 'start', change: { action, roleId, target, withRoleId: withText === NO_ROLE ? null : withText } };
}

/** Whether a member is one of those the change is about, whether or not they have the role already. */
function isTarget(member: GuildMember, { target, withRoleId }: RoleChange): boolean {
  if (withRoleId && !member.roles.cache.has(withRoleId)) return false;
  switch (target) {
    case 'everyone':
      return true;
    case 'humans':
      return !member.user.bot;
    case 'bots':
      return member.user.bot;
    case 'role':
      return withRoleId !== null;
    case 'none':
      // Everyone has @everyone
      return member.roles.cache.size <= 1;
  }
}

/** Whether the role is still to be given to or taken from a member. Those who have to accept the rules first get theirs afterwards. */
export const needsChange = (member: GuildMember, { action, roleId }: Pick<RoleChange, 'action' | 'roleId'>) =>
  action === 'give' ? !member.pending && !member.roles.cache.has(roleId) : member.roles.cache.has(roleId);

/** The members a change is about who don't have it yet. All of them have to be loaded, see `loadAllMembers`. */
export const findMembers = (guild: Guild, change: RoleChange): string[] =>
  guild.members.cache.filter((member) => isTarget(member, change) && needsChange(member, change)).map((member) => member.id);

/** Who a change is about in words, like `Humans with @Trainer`. */
export function describeTarget({ target, withRoleId }: RoleChange, t: Translate): string {
  if (!withRoleId) return t(`roleTools.targets.${target}`);
  // "Everyone with a role" are the members with it
  const who = t(`roleTools.targets.${target === 'everyone' ? 'role' : target}`);
  return t('roleTools.targets.with', { who, role: roleMention(withRoleId) });
}
