import { emojiButton } from './input';
import { escapeHtml, markdown, type Names } from './markdown';

/**
 * A member's profile as Discord pops it out next to the member list: the banner with the avatar over its edge, the name and
 * tag, mutual servers, the bio, the roles and a box to message them. Drawn for apps, from a copy of a real app's profile.
 */

export interface Profile {
  memberId: string;
  name: string;
  /** Apps keep a discriminator, shown after their username. */
  tag: string;
  bio?: string;
  /** Picture files for the banner and avatar, as data URLs or links. */
  banner?: string;
  roles: { name: string; color?: string; managed: boolean }[];
  /** Whether the one looking may hand out roles: Discord shows a plus to add one and a cross on the roles they could take away. */
  canManageRoles: boolean;
  /** The servers the one looking shares with them, by name. */
  servers: string[];
}

const icon = (size: number, paths: string) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const MORE = icon(
  16,
  '<path fill="currentColor" fill-rule="evenodd" d="M4 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10-2a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z" clip-rule="evenodd"/>',
);
const CHECK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M19.06 6.94a1.5 1.5 0 0 1 0 2.12l-8 8a1.5 1.5 0 0 1-2.12 0l-4-4a1.5 1.5 0 0 1 2.12-2.12L10 13.88l6.94-6.94a1.5 1.5 0 0 1 2.12 0Z" clip-rule="evenodd"/></svg>';
const ADD_APP = icon(16, '<path fill="currentColor" d="M8 5a1 1 0 0 0 0 2h7.59L5.29 17.3a1 1 0 1 0 1.42 1.4L17 8.42V16a1 1 0 1 0 2 0V6a1 1 0 0 0-1-1H8Z"/>');
const REMOVE = icon(
  12,
  '<path fill="currentColor" d="M17.3 18.7a1 1 0 0 0 1.4-1.4L13.42 12l5.3-5.3a1 1 0 0 0-1.42-1.4L12 10.58l-5.3-5.3a1 1 0 0 0-1.4 1.42L10.58 12l-5.3 5.3a1 1 0 1 0 1.42 1.4L12 13.42l5.3 5.3Z"/>',
);
const ADD_ROLE = icon(18, '<path fill="currentColor" d="M13 6a1 1 0 1 0-2 0v5H6a1 1 0 1 0 0 2h5v5a1 1 0 1 0 2 0v-5h5a1 1 0 1 0 0-2h-5V6Z"/>');

/** An 80px avatar, online: Discord's mask for that size leaves a 14px ring around the 16px dot, 4px in from the edge. */
function avatar(src: string): string {
  return `<div class="profile-avatar"><svg width="80" height="80" viewBox="0 0 80 80" aria-hidden="true"><foreignObject x="0" y="0" width="80" height="80" mask="url(#mask-avatar-status-80)"><img src="${src}" alt=""></foreignObject><circle class="member-online" cx="68" cy="68" r="8"/></svg></div>`;
}

function roles(profile: Profile): string {
  const chips = profile.roles.map((role) => {
    const remove = profile.canManageRoles && !role.managed ? `<span class="profile-role-remove">${REMOVE}</span>` : '';
    const dot = role.color ? ` style="background:${role.color}"` : '';
    return `<div class="profile-role"><span class="profile-role-dot"${dot}></span><span class="profile-role-name">${escapeHtml(role.name)}</span>${remove}</div>`;
  });
  const add = profile.canManageRoles ? `<div class="profile-role-add">${ADD_ROLE}</div>` : '';
  return `<section class="profile-section"><h1 class="profile-heading">Roles</h1><div class="profile-roles">${chips.join('')}${add}</div></section>`;
}

function mutuals(servers: string[], acronymOf: (name: string) => string): string {
  if (!servers.length) return '';
  const icons = servers.map((server) => `<span class="profile-server">${escapeHtml(acronymOf(server))}</span>`).join('');
  const text = `${servers.length} Mutual Server${servers.length === 1 ? '' : 's'}`;
  return `<div class="profile-mutuals"><span class="profile-servers">${icons}</span><span>${text}</span></div>`;
}

/** The popout, which page.css places beside the selected member in the member list. */
export function profilePopout(profile: Profile, avatarSrc: string, names: Names, acronymOf: (name: string) => string): string {
  const banner = profile.banner ? ` style="background-image:url('${profile.banner}')"` : '';
  const header = `<div class="profile-header"><div class="profile-banner"${banner}></div>${avatar(avatarSrc)}<div class="profile-more">${MORE}</div></div>`;
  const [username, discriminator] = profile.tag.split('#');
  const name = `<div class="profile-names"><div class="profile-name-row"><div class="profile-name">${escapeHtml(profile.name)} <span class="profile-app">${CHECK}<span>App</span></span></div></div><div class="profile-tag">${escapeHtml(username ?? '')}${discriminator ? `<span>#${escapeHtml(discriminator)}</span>` : ''}</div></div>`;
  const button = `<div class="profile-button">${ADD_APP}<span>Add App</span></div>`;
  // The page shows the button for the whole bio when it's cut off, as that depends on how the text wraps
  const bio = profile.bio
    ? `<section class="profile-section"><div class="profile-bio markup">${markdown(profile.bio, names)}</div><div class="profile-full-bio" hidden>View Full Bio</div></section>`
    : '';
  const body = `<div class="profile-body">${name}${mutuals(profile.servers, acronymOf)}${button}${bio}${roles(profile)}</div>`;
  const footer = `<div class="profile-footer"><div class="profile-message"><span>Message @${escapeHtml(profile.name)}</span><span class="profile-emoji">${emojiButton()}</span></div></div>`;
  return `<div class="profile">${header}${body}${footer}</div>`;
}
