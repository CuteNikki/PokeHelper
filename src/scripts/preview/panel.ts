import { escapeHtml } from './markdown';
import { memberAvatar, type Member } from './members';

/**
 * The panel at the bottom of the sidebar, like Discord's: the member's avatar with the status dot, their name and status, then
 * the microphone and headphones (each with a menu arrow) and the settings. Checked against a copy of a real one; its icons
 * are Discord's animated ones at rest, the microphone its plain icon, which the animation matches.
 */

const icon = (paths: string) => `<svg class="user-panel-icon" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const MIC = icon(
  '<path fill="currentColor" d="M12 2a4 4 0 0 0-4 4v4a4 4 0 0 0 8 0V6a4 4 0 0 0-4-4Z"/><path fill="currentColor" d="M6 10a1 1 0 0 0-2 0 8 8 0 0 0 7 7.94V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.06A8 8 0 0 0 20 10a1 1 0 1 0-2 0 6 6 0 0 1-12 0Z"/>',
);
/** In Discord's animation the headphones are drawn 4% bigger than the 24px grid, around its middle. */
const HEADPHONES = icon(
  '<path fill="currentColor" transform="matrix(1.04 0 0 1.04 -0.48 -0.48) translate(12 12.288)" d="M-8,-0.288 C-8,-4.706 -4.418,-8.288 0,-8.288 C4.418,-8.288 8,-4.706 8,-0.288 C8,0.405 7.954,1.072 7.854,1.712 C7.854,1.712 6,1.712 6,1.712 C5.056,1.712 4.167,2.157 3.6,2.912 C3.6,2.912 1.627,5.542 1.627,5.542 C1.158,6.168 1.036,6.988 1.304,7.723 C1.889,9.332 3.887,10.288 5.482,9.132 C8.839,6.701 10,3.38 10,-0.288 C10,-5.811 5.523,-10.288 0,-10.288 C-5.523,-10.288 -10,-5.811 -10,-0.288 C-10,3.38 -8.839,6.701 -5.482,9.132 C-3.887,10.288 -1.889,9.332 -1.304,7.723 C-1.036,6.988 -1.158,6.168 -1.627,5.542 C-1.627,5.542 -3.6,2.912 -3.6,2.912 C-4.167,2.157 -5.056,1.712 -6,1.712 C-6,1.712 -7.854,1.712 -7.854,1.712 C-7.954,1.072 -8,0.405 -8,-0.288z"/>',
);
const SETTINGS = icon(
  '<path fill="currentColor" transform="translate(12 12)" d="M-1.442,-10.906 C-1.895,-10.847 -2.147,-10.375 -2.078,-9.923 C-1.9,-8.757 -2.265,-7.721 -3.061,-7.391 C-3.857,-7.061 -4.848,-7.535 -5.546,-8.485 C-5.817,-8.853 -6.33,-9.009 -6.692,-8.731 C-7.458,-8.143 -8.143,-7.458 -8.731,-6.692 C-9.009,-6.33 -8.853,-5.817 -8.485,-5.546 C-7.535,-4.848 -7.061,-3.857 -7.391,-3.061 C-7.721,-2.265 -8.757,-1.9 -9.923,-2.078 C-10.375,-2.147 -10.847,-1.895 -10.906,-1.442 C-10.968,-0.97 -11,-0.489 -11,0 C-11,0.489 -10.968,0.97 -10.906,1.442 C-10.847,1.895 -10.375,2.147 -9.923,2.078 C-8.757,1.9 -7.721,2.265 -7.391,3.061 C-7.061,3.857 -7.535,4.847 -8.485,5.546 C-8.853,5.817 -9.009,6.329 -8.731,6.692 C-8.143,7.458 -7.458,8.143 -6.692,8.731 C-6.33,9.009 -5.817,8.853 -5.546,8.485 C-4.848,7.535 -3.857,7.061 -3.061,7.391 C-2.265,7.721 -1.9,8.757 -2.078,9.923 C-2.147,10.375 -1.895,10.847 -1.442,10.906 C-0.97,10.968 -0.489,11 0,11 C0.489,11 0.97,10.968 1.442,10.906 C1.895,10.847 2.147,10.375 2.078,9.923 C1.9,8.757 2.266,7.721 3.062,7.391 C3.858,7.061 4.848,7.535 5.546,8.485 C5.817,8.853 6.329,9.009 6.692,8.731 C7.458,8.143 8.143,7.458 8.731,6.692 C9.009,6.329 8.853,5.817 8.485,5.546 C7.535,4.848 7.061,3.857 7.391,3.061 C7.721,2.265 8.757,1.9 9.923,2.078 C10.375,2.147 10.847,1.895 10.906,1.442 C10.968,0.97 11,0.489 11,0 C11,-0.489 10.968,-0.97 10.906,-1.442 C10.847,-1.895 10.375,-2.147 9.923,-2.078 C8.757,-1.9 7.721,-2.265 7.391,-3.061 C7.061,-3.857 7.535,-4.848 8.485,-5.546 C8.853,-5.817 9.009,-6.33 8.731,-6.692 C8.143,-7.458 7.458,-8.143 6.692,-8.731 C6.329,-9.009 5.818,-8.853 5.547,-8.485 C4.849,-7.535 3.858,-7.061 3.062,-7.391 C2.266,-7.721 1.901,-8.757 2.079,-9.923 C2.148,-10.375 1.895,-10.847 1.442,-10.906 C0.97,-10.968 0.489,-11 0,-11 C-0.489,-11 -0.97,-10.968 -1.442,-10.906z M4,0 C4,2.209 2.209,4 0,4 C-2.209,4 -4,2.209 -4,0 C-4,-2.209 -2.209,-4 0,-4 C2.209,-4 4,-2.209 4,0z"/>',
);
const CHEVRON =
  '<svg class="user-panel-chevron" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.3 9.3a1 1 0 0 1 1.4 0l5.3 5.29 5.3-5.3a1 1 0 1 1 1.4 1.42l-6 6a1 1 0 0 1-1.4 0l-6-6a1 1 0 0 1 0-1.42Z"/></svg>';

/** A button with its menu arrow next to it, like the microphone's. */
const withMenu = (button: string) =>
  `<div class="user-panel-pair"><div class="user-panel-button">${button}</div><div class="user-panel-menu">${CHEVRON}</div></div>`;

/** The panel for the member looking at the server: online, with their custom status or else "Online" under their name. */
export function userPanel(member: Member, avatar: string): string {
  const account = `<div class="user-panel-account"><div class="user-panel-avatar">${memberAvatar({ ...member, online: true }, avatar)}</div><div class="user-panel-names"><div class="user-panel-name">${escapeHtml(member.name)}</div><div class="user-panel-status">${escapeHtml(member.status ?? 'Online')}</div></div></div>`;
  const buttons = `<div class="user-panel-buttons">${withMenu(MIC)}${withMenu(HEADPHONES)}<div class="user-panel-button">${SETTINGS}</div></div>`;
  return `<section class="user-panel">${account}${buttons}</section>`;
}
