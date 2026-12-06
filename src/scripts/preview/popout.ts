import { emojiButton } from './input';
import { escapeHtml, markdown, type Names } from './markdown';

/**
 * A member's profile as Discord pops it out next to the member list: the banner with the avatar over its edge, the name and
 * tag, mutual servers, the bio, the roles and a box to message them. Drawn from copies of real ones, an app's and members'.
 */

export interface Profile {
  memberId: string;
  name: string;
  /** Their username; apps keep a discriminator after theirs. */
  tag: string;
  /** Apps have the APP tag and a button to add them. */
  app: boolean;
  online: boolean;
  bio?: string;
  /** The banner picture, as a data URL or link. */
  banner?: string;
  /** Without a banner picture, the color the banner is. */
  bannerColor?: string;
  /** Whether the one looking may moderate members, which puts the button for Mod View on a member's banner (not an app's). */
  canModerate: boolean;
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
const MOD_VIEW = icon(
  16,
  '<path fill="currentColor" d="M5.26 12.45c.1.03.18.08.25.14l.52.44 5.26 5.26a1 1 0 0 1 0 1.42l-.58.58a1 1 0 0 1-1.42 0l-1.61-1.61a.25.25 0 0 0-.36 0L6.3 19.7a1 1 0 0 0-.29.7V21a1 1 0 0 1-1 1H3.41a1 1 0 0 1-.7-.3l-.42-.4a1 1 0 0 1-.29-.71V19a1 1 0 0 1 1-1h.59a1 1 0 0 0 .7-.3l1.03-1.02c.1-.1.1-.26 0-.36l-1.61-1.61a1 1 0 0 1 0-1.42l.58-.58a1 1 0 0 1 .97-.26ZM18.01 10.37a1 1 0 0 1-1.4-.11L13.86 7a1 1 0 0 1 0-1.3l2.7-3.18c.28-.34.7-.53 1.14-.53H21a1 1 0 0 1 1 1v3.3c0 .45-.2.86-.53 1.15L18 10.37Z"/><path fill="currentColor" d="M7.45 2.53A1.5 1.5 0 0 0 6.3 2H3a1 1 0 0 0-1 1v3.3c0 .45.2.86.53 1.15l11.72 9.92c.11.1.12.26.02.36L13.2 18.8a1 1 0 0 0 0 1.42l.58.58a1 1 0 0 0 1.42 0l1.61-1.61c.1-.1.26-.1.36 0l.53.53a1 1 0 0 1 .29.7V21a1 1 0 0 0 1 1h1.59a1 1 0 0 0 .7-.3l.42-.4a1 1 0 0 0 .29-.71V19a1 1 0 0 0-1-1h-.59a1 1 0 0 1-.7-.3l-.53-.52a.25.25 0 0 1 0-.36l1.61-1.61a1 1 0 0 0 0-1.42l-.58-.58a1 1 0 0 0-1.42 0l-1.06 1.06c-.1.1-.27.1-.36-.02L7.45 2.53Z"/>',
);
const ADD_FRIEND = icon(
  16,
  '<path fill="currentColor" d="M19 14a1 1 0 0 1 1 1v3h3a1 1 0 0 1 0 2h-3v3a1 1 0 0 1-2 0v-3h-3a1 1 0 1 1 0-2h3v-3a1 1 0 0 1 1-1Z"/><path fill="currentColor" d="M16.83 12.93c.26-.27.26-.75-.08-.92A9.5 9.5 0 0 0 12.47 11h-.94A9.53 9.53 0 0 0 2 20.53c0 .81.66 1.47 1.47 1.47h.22c.24 0 .44-.17.5-.4.29-1.12.84-2.17 1.32-2.91.14-.21.43-.1.4.15l-.26 2.61c-.02.3.2.55.5.55h7.64c.12 0 .17-.31.06-.36C12.82 21.14 12 20.22 12 19a3 3 0 0 1 3-3h.5a.5.5 0 0 0 .5-.5V15c0-.8.31-1.53.83-2.07ZM12 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/>',
);
const ADD_ROLE = icon(18, '<path fill="currentColor" d="M13 6a1 1 0 1 0-2 0v5H6a1 1 0 1 0 0 2h5v5a1 1 0 1 0 2 0v-5h5a1 1 0 1 0 0-2h-5V6Z"/>');

/**
 * An 80px avatar with the status: Discord's mask for that size leaves a 14px ring around the 16px status, 4px in from the edge,
 * a dot when they're online and a ring when not.
 */
function avatar(src: string, online: boolean): string {
  const status = online
    ? '<circle class="member-online" cx="68" cy="68" r="8"/>'
    : '<rect class="member-offline" x="60" y="60" width="16" height="16" mask="url(#mask-status-offline)"/>';
  return `<div class="profile-avatar"><svg width="80" height="80" viewBox="0 0 80 80" aria-hidden="true"><foreignObject x="0" y="0" width="80" height="80" mask="url(#mask-avatar-status-80)"><img src="${src}" alt=""></foreignObject>${status}</svg></div>`;
}

/** The roles under a heading, or without any, only the button to add one with its label, if they may. */
function roles(profile: Profile): string {
  if (!profile.roles.length) {
    return profile.canManageRoles ? `<div class="profile-roles"><div class="profile-role-add labelled">${ADD_ROLE}<span>Add role</span></div></div>` : '';
  }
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
  const banner = profile.banner
    ? ` style="background-image:url('${profile.banner}')"`
    : profile.bannerColor
      ? ` style="background-color:${profile.bannerColor}"`
      : '';
  // On a member's banner, Mod View for those who may moderate and a button to add them as a friend, then More on every one
  const buttons = [...(profile.app ? [] : [...(profile.canModerate ? [MOD_VIEW] : []), ADD_FRIEND]), MORE];
  const header = `<div class="profile-header"><div class="profile-banner"${banner}></div>${avatar(avatarSrc, profile.online)}<div class="profile-banner-buttons">${buttons.map((button) => `<div class="profile-banner-button">${button}</div>`).join('')}</div></div>`;
  const [username, discriminator] = profile.tag.split('#');
  const tag = profile.app ? ` <span class="profile-app">${CHECK}<span>App</span></span>` : '';
  const name = `<div class="profile-names${profile.app ? ' app' : ''}"><div class="profile-name-row"><div class="profile-name">${escapeHtml(profile.name)}${tag}</div></div><div class="profile-tag">${escapeHtml(username ?? '')}${discriminator ? `<span>#${escapeHtml(discriminator)}</span>` : ''}</div></div>`;
  const button = profile.app ? `<div class="profile-button">${ADD_APP}<span>Add App</span></div>` : '';
  // The page shows the button for the whole bio when it's cut off, as that depends on how the text wraps
  const bio = profile.bio
    ? `<section class="profile-section"><div class="profile-bio markup">${markdown(profile.bio, names)}</div><div class="profile-full-bio" hidden>View Full Bio</div></section>`
    : '';
  const body = `<div class="profile-body">${name}${mutuals(profile.servers, acronymOf)}${button}${bio}${roles(profile)}</div>`;
  const footer = `<div class="profile-footer"><div class="profile-message"><span>Message @${escapeHtml(profile.name)}</span><span class="profile-emoji">${emojiButton()}</span></div></div>`;
  return `<div class="profile">${header}${body}${footer}</div>`;
}
