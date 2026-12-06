import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { escapeHtml } from './markdown';

/**
 * Discord's chat input under the chat, with what a member is typing, and the command picker above it once they type a slash:
 * the app's icon in the rail on the left, then its commands with what they do. Or, while they fill in a command's option, the
 * option and what it's for in a bar on the input, and what the app suggests for it above. Checked against copies of real ones.
 */

/** A command's option being filled in: what it's for, what's typed so far and what the app suggests for it. */
export interface TypedOption {
  name: string;
  description: string;
  value: string;
  /** How many of the command's other options aren't in the input yet. */
  more: number;
  choices: string[];
}

/** What a step typed into the chat input, in which channel, and the commands that start with it after a slash. */
export interface ChatInput {
  text: string;
  channel: string;
  app: { name: string; avatar: string };
  commands?: { name: string; description: string }[];
  option?: TypedOption;
}

// Discord's icons, the resting frame of the animated ones
const GIFT =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="translate(12 12)"><path fill="currentColor" d="M-7,10 C-8.105,10 -9,9.105 -9,8 C-9,8 -9,2.5 -9,2.5 C-9,2.224 -8.776,2 -8.5,2 C-8.5,2 -1.5,2 -1.5,2 C-1.224,2 -1,2.224 -1,2.5 C-1,2.5 -1,9.5 -1,9.5 C-1,9.776 -1.224,10 -1.5,10 C-1.5,10 -7,10 -7,10z M1,9.5 C1,9.776 1.224,10 1.5,10 C1.5,10 7,10 7,10 C8.105,10 9,9.105 9,8 C9,8 9,2.5 9,2.5 C9,2.224 8.776,2 8.5,2 C8.5,2 1.5,2 1.5,2 C1.224,2 1,2.224 1,2.5 C1,2.5 1,9.5 1,9.5z"/><path fill="currentColor" d="M-10,-2 C-10,-3.105 -9.105,-4 -8,-4 C-8,-4 8,-4 8,-4 C9.105,-4 10,-3.105 10,-2 C10,-2 10,-0.5 10,-0.5 C10,-0.224 9.776,0 9.5,0 C9.5,0 -9.5,0 -9.5,0 C-9.776,0 -10,-0.224 -10,-0.5 C-10,-0.5 -10,-2 -10,-2z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M7,-6 C7,-7.657 5.657,-9 4,-9 C4,-9 3.911,-9 3.911,-9 C2.494,-9 1.259,-8.036 0.915,-6.661 C0.915,-6.661 0,-3 0,-3 C0,-3 4,-3 4,-3 C5.657,-3 7,-4.343 7,-6 C7,-6 7,-6 7,-6z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M-7,-6 C-7,-7.657 -5.657,-9 -4,-9 C-4,-9 -3.911,-9 -3.911,-9 C-2.494,-9 -1.259,-8.036 -0.915,-6.661 C-0.915,-6.661 0,-3 0,-3 C0,-3 -4,-3 -4,-3 C-5.657,-3 -7,-4.343 -7,-6 C-7,-6 -7,-6 -7,-6z"/></g></svg>';
const GIF =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><mask id="gif-letters" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="white"/><g transform="translate(12 12)" fill="black"><path d="M3.03,3.719 C3.03,3.719 4.604,3.719 4.604,3.719 C4.604,3.719 4.604,0.895 4.604,0.895 C4.604,0.895 7.364,0.895 7.364,0.895 C7.364,0.895 7.364,-0.529 7.364,-0.529 C7.364,-0.529 4.604,-0.529 4.604,-0.529 C4.604,-0.529 4.604,-2.296 4.604,-2.296 C4.604,-2.296 8,-2.296 8,-2.296 C8,-2.296 8,-3.719 8,-3.719 C8,-3.719 3.03,-3.719 3.03,-3.719 C3.03,-3.719 3.03,3.719 3.03,3.719z"/><path d="M1.52,3.719 C1.52,3.719 -0.054,3.719 -0.054,3.719 C-0.054,3.719 -0.054,-3.719 -0.054,-3.719 C-0.054,-3.719 1.52,-3.719 1.52,-3.719 C1.52,-3.719 1.52,3.719 1.52,3.719z"/><path d="M-4.82,3.87 C-5.445,3.87 -5.998,3.708 -6.48,3.385 C-6.962,3.062 -7.335,2.608 -7.601,2.026 C-7.867,1.437 -8,0.762 -8,0 C-8,-0.755 -7.86,-1.423 -7.58,-2.005 C-7.293,-2.587 -6.879,-3.043 -6.34,-3.374 C-5.794,-3.705 -5.144,-3.87 -4.389,-3.87 C-3.749,-3.87 -3.178,-3.734 -2.675,-3.461 C-2.165,-3.188 -1.78,-2.803 -1.521,-2.307 C-1.521,-2.307 -2.739,-1.434 -2.739,-1.434 C-3.106,-2.11 -3.652,-2.447 -4.378,-2.447 C-5.039,-2.447 -5.546,-2.232 -5.898,-1.801 C-6.25,-1.377 -6.426,-0.776 -6.426,0 C-6.426,0.783 -6.25,1.387 -5.898,1.811 C-5.546,2.235 -5.039,2.447 -4.378,2.447 C-4.083,2.447 -3.813,2.393 -3.569,2.285 C-3.317,2.17 -3.124,2.016 -2.987,1.822 C-2.987,1.822 -2.987,0.895 -2.987,0.895 C-2.987,0.895 -4.701,0.895 -4.701,0.895 C-4.701,0.895 -4.701,-0.507 -4.701,-0.507 C-4.701,-0.507 -1.456,-0.507 -1.456,-0.507 C-1.456,-0.507 -1.456,3.719 -1.456,3.719 C-1.456,3.719 -2.728,3.719 -2.728,3.719 C-2.728,3.719 -2.933,3.007 -2.933,3.007 C-3.357,3.582 -3.986,3.87 -4.82,3.87z"/></g></mask><g mask="url(#gif-letters)"><path transform="translate(12 12)" fill="currentColor" d="M-7,-10 C-8.657,-10 -10,-8.657 -10,-7 C-10,-7 -10,7 -10,7 C-10,8.657 -8.657,10 -7,10 C-7,10 7,10 7,10 C8.657,10 10,8.657 10,7 C10,7 10,-7 10,-7 C10,-8.657 8.657,-10 7,-10 C7,-10 -7,-10 -7,-10z"/></g></svg>';
const STICKER =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path transform="translate(12 12)" fill="currentColor" d="M-6,-10 C-6,-10 6,-10 6,-10 C8.209,-10 10,-8.209 10,-6 C10,-6 10,1.5 10,1.5 C10,1.776 9.776,2 9.5,2 C9.5,2 7,2 7,2 C4.239,2 2,4.239 2,7 C2,7 2,9.5 2,9.5 C2,9.776 1.776,10 1.5,10 C1.5,10 -6,10 -6,10 C-8.209,10 -10,8.209 -10,6 C-10,6 -10,-6 -10,-6 C-10,-8.209 -8.209,-10 -6,-10z M9.659,4 C9.692,4 9.714,4.034 9.7,4.064 C9.555,4.363 9.36,4.64 9.121,4.879 C9.121,4.879 4.879,9.121 4.879,9.121 C4.64,9.36 4.363,9.555 4.064,9.7 C4.034,9.714 4,9.692 4,9.659 C4,9.659 4,9.172 4,9.172 C4,9.172 4,7 4,7 C4,5.343 5.343,4 7,4 C7,4 9.172,4 9.172,4 C9.172,4 9.659,4 9.659,4z M-5.5,-2 C-4.672,-2 -4,-2.672 -4,-3.5 C-4,-4.328 -4.672,-5 -5.5,-5 C-6.328,-5 -7,-4.328 -7,-3.5 C-7,-2.672 -6.328,-2 -5.5,-2z M7,-3.5 C7,-4.328 6.328,-5 5.5,-5 C4.672,-5 4,-4.328 4,-3.5 C4,-2.672 4.672,-2 5.5,-2 C6.328,-2 7,-2.672 7,-3.5z M-2.911,-0.556 C-3.218,-1.015 -3.84,-1.138 -4.299,-0.831 C-4.758,-0.524 -4.88,0.097 -4.573,0.556 C-3.588,2.027 -1.908,3 0,3 C1.908,3 3.588,2.027 4.573,0.556 C4.88,0.097 4.757,-0.524 4.298,-0.831 C3.839,-1.138 3.218,-1.015 2.911,-0.556 C2.281,0.385 1.212,1 0,1 C-1.212,1 -2.281,0.385 -2.911,-0.556z"/></svg>';
const APPS =
  '<svg viewBox="0 0 96 96" aria-hidden="true"><g transform="matrix(2.7 0 0 2.7 -79.6 -81.351)"><g transform="translate(32.022 32.647) scale(1)"><path transform="translate(7.180 7.181)" fill="currentColor" d="M-6.555,1.641 C-6.93,3.042 -6.1,4.481 -4.699,4.857 C-4.699,4.857 1.641,6.555 1.641,6.555 C3.041,6.931 4.482,6.099 4.857,4.699 C4.857,4.699 6.555,-1.641 6.555,-1.641 C6.93,-3.042 6.099,-4.481 4.699,-4.857 C4.699,-4.857 -1.641,-6.556 -1.641,-6.556 C-3.041,-6.931 -4.482,-6.1 -4.857,-4.699 C-4.857,-4.699 -6.555,1.641 -6.555,1.641z"/></g><g transform="translate(47.443 32.419) scale(1)"><path transform="translate(7.802 7.022)" fill="currentColor" d="M-6.478,2.404 C-7.552,4.372 -6.127,6.772 -3.885,6.772 C-3.885,6.772 3.886,6.772 3.886,6.772 C6.128,6.772 7.552,4.372 6.479,2.404 C6.479,2.404 2.593,-4.719 2.593,-4.719 C1.474,-6.772 -1.473,-6.772 -2.593,-4.719 C-2.593,-4.719 -6.478,2.404 -6.478,2.404z"/></g><g transform="translate(32.120 49.045) scale(1)"><path transform="translate(7.082 7.047)" fill="currentColor" d="M-0.941,-6.268 C-0.421,-6.797 0.42,-6.797 0.941,-6.268 C0.941,-6.268 2.057,-5.133 2.057,-5.133 C2.27,-4.917 2.548,-4.78 2.846,-4.745 C2.846,-4.745 4.412,-4.562 4.412,-4.562 C5.141,-4.477 5.666,-3.806 5.585,-3.061 C5.585,-3.061 5.411,-1.463 5.411,-1.463 C5.378,-1.158 5.447,-0.851 5.606,-0.591 C5.606,-0.591 6.442,0.772 6.442,0.772 C6.832,1.407 6.645,2.244 6.023,2.644 C6.023,2.644 4.691,3.502 4.691,3.502 C4.437,3.665 4.244,3.912 4.144,4.201 C4.144,4.201 3.621,5.718 3.621,5.718 C3.378,6.424 2.62,6.797 1.926,6.551 C1.926,6.551 0.438,6.022 0.438,6.022 C0.154,5.922 -0.155,5.922 -0.438,6.022 C-0.438,6.022 -1.927,6.551 -1.927,6.551 C-2.62,6.797 -3.378,6.424 -3.622,5.718 C-3.622,5.718 -4.145,4.201 -4.145,4.201 C-4.244,3.912 -4.437,3.665 -4.691,3.502 C-4.691,3.502 -6.024,2.644 -6.024,2.644 C-6.645,2.244 -6.832,1.407 -6.443,0.772 C-6.443,0.772 -5.606,-0.591 -5.606,-0.591 C-5.447,-0.851 -5.378,-1.158 -5.412,-1.463 C-5.412,-1.463 -5.585,-3.061 -5.585,-3.061 C-5.666,-3.806 -5.142,-4.477 -4.412,-4.562 C-4.412,-4.562 -2.847,-4.745 -2.847,-4.745 C-2.548,-4.78 -2.27,-4.917 -2.057,-5.133 C-2.057,-5.133 -0.941,-6.268 -0.941,-6.268z"/></g><g transform="translate(62.694 63.320) scale(-1)"><path transform="translate(7.247 7.247)" fill="currentColor" d="M1.513,-5.592 C0.993,-6.997 -0.994,-6.997 -1.514,-5.592 C-1.514,-5.592 -2.191,-3.761 -2.191,-3.761 C-2.46,-3.034 -3.034,-2.46 -3.762,-2.191 C-3.762,-2.191 -5.592,-1.513 -5.592,-1.513 C-6.997,-0.994 -6.997,0.993 -5.592,1.513 C-5.592,1.513 -3.762,2.191 -3.762,2.191 C-3.034,2.46 -2.46,3.034 -2.191,3.761 C-2.191,3.761 -1.514,5.592 -1.514,5.592 C-0.994,6.997 0.993,6.997 1.513,5.592 C1.513,5.592 2.19,3.761 2.19,3.761 C2.46,3.034 3.033,2.46 3.761,2.191 C3.761,2.191 5.592,1.513 5.592,1.513 C6.997,0.993 6.997,-0.994 5.592,-1.513 C5.592,-1.513 3.761,-2.191 3.761,-2.191 C3.033,-2.46 2.46,-3.034 2.19,-3.761 C2.19,-3.761 1.513,-5.592 1.513,-5.592z"/></g></g></svg>';
const PLUS =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 3a1 1 0 1 0-2 0v8H3a1 1 0 1 0 0 2h8v8a1 1 0 0 0 2 0v-8h8a1 1 0 0 0 0-2h-8V3Z"/></svg>';

const CLOSE =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 23a11 11 0 1 0 0-22 11 11 0 0 0 0 22Zm4.7-15.7a1 1 0 0 0-1.4 0L12 10.58l-3.3-3.3a1 1 0 0 0-1.4 1.42L10.58 12l-3.3 3.3a1 1 0 1 0 1.42 1.4L12 13.42l3.3 3.3a1 1 0 0 0 1.4-1.42L13.42 12l3.3-3.3a1 1 0 0 0 0-1.4Z" clip-rule="evenodd"/></svg>';

const SMILE =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 23a11 11 0 1 0 0-22 11 11 0 0 0 0 22ZM6.5 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-9.8 1.17a1 1 0 0 1 1.39.27 3.5 3.5 0 0 0 5.82 0 1 1 0 0 1 1.66 1.12 5.5 5.5 0 0 1-9.14 0 1 1 0 0 1 .27-1.4Z" clip-rule="evenodd"/></svg>';

/**
 * The emoji button shows a grey face from Discord's sheet of them, which isn't in the repository: put it in assets/discord as
 * emoji-sprite.png (discord.com/assets/decf85f79e02d276.png). Without it, the smiley of Add Reaction.
 */
const SPRITE = join(process.cwd(), 'assets', 'discord', 'emoji-sprite.png');
export function emojiButton(): string {
  if (!existsSync(SPRITE)) return SMILE;
  const url = `data:image/png;base64,${readFileSync(SPRITE).toString('base64')}`;
  return `<span class="chat-input-emoji" style="--sprite:url('${url}')"></span>`;
}

function picker(input: ChatInput, commands: NonNullable<ChatInput['commands']>): string {
  const app = escapeHtml(input.app.name);
  const rows = commands.map(
    (command) =>
      `<div class="command-row"><div class="command-info"><div class="command-name">/${escapeHtml(command.name)}</div><div class="command-description">${escapeHtml(command.description)}</div></div><div class="command-app">${app}</div></div>`,
  );
  const avatar = `src="${input.app.avatar}" alt=""`;
  return `<div class="command-picker"><div class="command-rail"><img class="command-rail-icon" ${avatar}></div><div class="command-list"><div class="command-heading"><img ${avatar}><span>${app}</span></div>${rows.join('')}</div></div>`;
}

/**
 * The command with the option being filled in: a bar on the input with the option and what it's for, the app's avatar where the
 * plus was, the command's name and the option as a pill with the value in it, then how many options are left, and only the
 * emoji button. Above it, what the app suggests, like Discord shows them before anything is picked.
 */
function withOption(input: ChatInput, option: TypedOption): string {
  const bar = `<div class="chat-input-bar"><div class="chat-input-bar-info"><span class="chat-input-bar-option">${escapeHtml(option.name)}</span><span class="chat-input-bar-description">${escapeHtml(option.description)}</span></div><div class="chat-input-bar-close">${CLOSE}</div></div>`;
  const more = option.more ? `<span class="chat-input-more">+${option.more} more</span>` : '';
  const pill = `<span class="option-pill"><span class="option-pill-key">${escapeHtml(option.name)}</span><span class="option-pill-value">${escapeHtml(option.value)}</span></span>`;
  const text = `<div class="chat-input-text command"><span class="chat-input-command">${escapeHtml(input.text)}</span>${pill}${more}</div>`;
  const app = `<div class="chat-input-app"><img src="${input.app.avatar}" alt=""></div>`;
  const rows = option.choices.map((choice) => `<div class="option-choice">${escapeHtml(choice)}</div>`).join('');
  const list = option.choices.length ? `<div class="option-list"><h3 class="option-list-title">Options</h3>${rows}</div>` : '';
  const buttons = `<div class="chat-input-buttons"><div class="chat-input-button">${emojiButton()}</div></div>`;
  return `<div class="chat-input"><div class="chat-input-box">${list}${bar}<div class="chat-input-row">${app}${text}${buttons}</div></div></div>`;
}

export function chatInput(input: ChatInput): string {
  if (input.option) return withOption(input, input.option);
  const text = input.text
    ? `<div class="chat-input-text">${escapeHtml(input.text)}</div>`
    : `<div class="chat-input-text placeholder">Message #${escapeHtml(input.channel)}</div>`;
  const buttons = [GIFT, GIF, STICKER, emojiButton(), APPS].map((icon) => `<div class="chat-input-button">${icon}</div>`).join('');
  const list = input.commands ? picker(input, input.commands) : '';
  return `<div class="chat-input"><div class="chat-input-box">${list}<div class="chat-input-row"><div class="chat-input-button attach">${PLUS}</div>${text}<div class="chat-input-buttons">${buttons}</div></div></div></div>`;
}
