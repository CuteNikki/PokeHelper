import { DiscordAPIError, type Guild, type GuildMember } from 'discord.js';

import { getBotLookBio, saveBotLookBio } from 'database/botLook';

import { pictureType } from 'utility/messages/pictureType';

/**
 * How the bot looks on one server: its own avatar, banner, About Me and nickname there. Each one left out wears the bot's global look,
 * which follows the seasons. Discord keeps the avatar, banner and nickname with the bot's member; only the About Me is kept by the bot.
 */

export const BotLookLimits = {
  /** Characters in a nickname. */
  nickname: 32,
  /** Characters in an About Me on a server, which Discord allows more of than in a user's own. */
  bio: 300,
  /** Bytes of an avatar or banner. */
  picture: 10 * 1024 * 1024,
} as const;

/** The bot's avatar and banner, which can have a server's own picture. */
export type BotLookPicture = 'avatar' | 'banner';
export const BOT_LOOK_PICTURES: BotLookPicture[] = ['avatar', 'banner'];

/** Big enough for the dashboard's look at the profile and the settings panel. */
const PICTURE_SIZE = 512;

export interface BotLook {
  nickname: string | null;
  bio: string | null;
  /** Where the server's own pictures are, or null where it wears the global ones. */
  avatar: string | null;
  banner: string | null;
}

/** What to change: a new value, or null to go back to the global look. Left out, it stays as it is. */
export interface BotLookChanges {
  nickname?: string | null;
  bio?: string | null;
  avatar?: Uint8Array | null;
  banner?: Uint8Array | null;
}

/** Why Discord didn't take a change. */
export type BotLookProblem = 'tooSoon' | 'nicknamePermission' | 'notPicture' | 'tooBig' | 'refused';

export class BotLookError extends Error {
  constructor(public problem: BotLookProblem) {
    super(problem);
  }
}

/** How the bot looks on a server now. */
export async function getBotLook(guild: Guild): Promise<BotLook> {
  const me = guild.members.me ?? (await guild.members.fetchMe());
  return {
    nickname: me.nickname,
    bio: await getBotLookBio(guild.id),
    avatar: me.avatarURL({ size: PICTURE_SIZE }),
    banner: me.bannerURL({ size: PICTURE_SIZE * 2 }),
  };
}

/** Whether the bot may change its own nickname on a server, which it needs a permission for, unlike its pictures and About Me. */
export const canChangeNickname = (guild: Guild) => guild.members.me?.permissions.has('ChangeNickname') ?? true;

/** Why a picture can't be used, or null if it can. Discord looks at it again. */
export function pictureProblem(data: Uint8Array): BotLookProblem | null {
  if (data.byteLength > BotLookLimits.picture) return 'tooBig';
  return pictureType(data) ? null : 'notPicture';
}

/** Error codes Discord answers with. */
const MISSING_PERMISSIONS = 50013;
const INVALID_FORM = 50035;

function problemOf(error: unknown): BotLookProblem | null {
  if (!(error instanceof DiscordAPIError)) return null;
  // Avatars and banners can only change a couple of times an hour, which Discord says in the error's details
  if (JSON.stringify(error.rawError).includes('RATE_LIMIT')) return 'tooSoon';
  if (error.code === MISSING_PERMISSIONS) return 'nicknamePermission';
  if (error.code === INVALID_FORM) return 'refused';
  return null;
}

/** Change how the bot looks on a server, all at once, giving its changed member. Throws a {@link BotLookError} when Discord doesn't take it. */
export async function changeBotLook(guild: Guild, changes: BotLookChanges): Promise<GuildMember> {
  for (const part of BOT_LOOK_PICTURES) {
    const picture = changes[part];
    const problem = picture ? pictureProblem(picture) : null;
    if (problem) throw new BotLookError(problem);
  }
  if (changes.nickname !== undefined && !canChangeNickname(guild)) throw new BotLookError('nicknamePermission');

  const { nickname, bio, avatar, banner } = changes;
  let member: GuildMember;
  try {
    // Left out where they're undefined, so they stay as they are
    member = await guild.members.editMe({
      nick: nickname,
      bio,
      // As files, which discord.js sends with their kind, so GIFs stay animated
      avatar: avatar && Buffer.from(avatar),
      banner: banner && Buffer.from(banner),
    });
  } catch (error) {
    const problem = problemOf(error);
    if (problem) throw new BotLookError(problem);
    throw error;
  }
  // Discord tells everyone a moment later, but whoever changed it sees it right away
  guild.members.cache.set(member.id, member);
  if (bio !== undefined) await saveBotLookBio(guild.id, bio);
  return member;
}
