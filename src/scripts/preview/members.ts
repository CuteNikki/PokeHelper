import { escapeHtml } from './markdown';

/**
 * The member list on the right of the chat, like Discord's: members who are online, then those who are offline and faded,
 * each with their avatar, their name in their role's color, an APP tag on apps and their custom status under it. Checked
 * against a copy of a real one.
 */

export interface Member {
  id: string;
  name: string;
  /** The color of their highest role, for their name; without one, the list's gray. */
  color?: string;
  bot: boolean;
  online: boolean;
  /** Their custom status, under their name while they're online. */
  status?: string;
}

/** Discord's default avatar for an account without its own, one of 6 picked by when the account was made. */
export const defaultAvatar = (id: string) => `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(id) >> 22n) % 6}.png`;

/** How wide the member list is: Discord's default, as in page.css. */
export const MEMBER_LIST_WIDTH = 264;

const CHECK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M19.06 6.94a1.5 1.5 0 0 1 0 2.12l-8 8a1.5 1.5 0 0 1-2.12 0l-4-4a1.5 1.5 0 0 1 2.12-2.12L10 13.88l6.94-6.94a1.5 1.5 0 0 1 2.12 0Z" clip-rule="evenodd"/></svg>';

/**
 * Discord's masks for a 32px avatar: round, with a hole at the bottom right for the status dot while the member is online.
 * From Discord's code, which sizes them from a table (32px avatar, 10px dot, 3px gap).
 */
export const MEMBER_MASKS =
  '<svg class="member-masks" width="0" height="0" aria-hidden="true"><defs>' +
  '<mask id="mask-avatar" maskContentUnits="objectBoundingBox" viewBox="0 0 1 1"><circle fill="white" cx="0.5" cy="0.5" r="0.5"/></mask>' +
  '<mask id="mask-avatar-status" maskContentUnits="objectBoundingBox" viewBox="0 0 1 1"><circle fill="white" cx="0.5" cy="0.5" r="0.5"/><circle fill="black" cx="0.84375" cy="0.84375" r="0.25"/></mask>' +
  // The same for an 80px avatar, like a profile's (16px dot, 6px gap, 4px in from the edge)
  '<mask id="mask-avatar-status-80" maskContentUnits="objectBoundingBox" viewBox="0 0 1 1"><circle fill="white" cx="0.5" cy="0.5" r="0.5"/><circle fill="black" cx="0.85" cy="0.85" r="0.175"/></mask>' +
  // The offline status, a ring
  '<mask id="mask-status-offline" maskContentUnits="objectBoundingBox" viewBox="0 0 1 1"><circle fill="white" cx="0.5" cy="0.5" r="0.5"/><circle fill="black" cx="0.5" cy="0.5" r="0.25"/></mask>' +
  '</defs></svg>';

/** A 32px avatar, with the status dot while the member is online. */
export function memberAvatar(member: Member, src: string): string {
  const picture = (mask: string) => `<foreignObject x="0" y="0" width="32" height="32" mask="url(#${mask})"><img src="${src}" alt=""></foreignObject>`;
  if (!member.online) return `<svg class="member-avatar" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">${picture('mask-avatar')}</svg>`;
  return `<svg class="member-avatar" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">${picture('mask-avatar-status')}<circle class="member-online" cx="27" cy="27" r="5"/></svg>`;
}

function row(member: Member, src: string, selected: boolean): string {
  const color = member.color ? ` style="color:${member.color}"` : '';
  const tag = member.bot ? `<span class="member-tag">${CHECK}<span>App</span></span>` : '';
  const status = member.online && member.status ? `<div class="member-status">${escapeHtml(member.status)}</div>` : '';
  return `<div class="member${member.online ? '' : ' offline'}${selected ? ' selected' : ''}"><div class="member-avatar-box">${memberAvatar(member, src)}</div><div class="member-text"><div class="member-name-line"><span class="member-name"${color}>${escapeHtml(member.name)}</span>${tag}</div>${status}</div></div>`;
}

const group = (title: string, members: Member[], avatarOf: (member: Member) => string, selectedId?: string) =>
  members.length
    ? `<h3 class="members-group">${escapeHtml(title)} — ${members.length}</h3>${members.map((member) => row(member, avatarOf(member), member.id === selectedId)).join('')}`
    : '';

/**
 * The whole list, online members first, each group sorted by name like Discord does without roles shown on their own, with
 * the member whose profile is open selected.
 */
export function memberList(members: Member[], avatarOf: (member: Member) => string, selectedId?: string): string {
  const byName = (a: Member, b: Member) => a.name.localeCompare(b.name, 'en');
  const online = members.filter((member) => member.online).sort(byName);
  const offline = members.filter((member) => !member.online).sort(byName);
  return `<aside class="members">${group('Online', online, avatarOf, selectedId)}${group('Offline', offline, avatarOf, selectedId)}</aside>`;
}
