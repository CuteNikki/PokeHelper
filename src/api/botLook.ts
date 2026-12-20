import { createHash } from 'node:crypto';

import type { Access } from 'api/access';
import { asFields, asText, orNull } from 'api/content';
import { ApiError } from 'api/error';
import type { ApiErrorCode, BotLookAnswer, BotLookPictureChoice, BotLookSettings } from 'api/types';

import { deleteMessageFile, getMessageFile } from 'database/customMessages';

import { settingLabel } from 'settings/index';

import {
  BOT_LOOK_PICTURES,
  BotLookError,
  BotLookLimits,
  canChangeNickname,
  changeBotLook,
  getBotLook,
  type BotLook,
  type BotLookChanges,
  type BotLookProblem,
} from 'utility/botLook';
import { readDescription } from 'utility/description';
import { recordChange } from 'utility/history';

/** The upload IDs pictures get, which only have these. */
const MAX_UPLOAD_ID = 64;

/** What the page gets for what's set: texts as they are, and only whether there's a picture of its own, as its link changes with each one. */
const settingsOf = (look: BotLook): BotLookSettings => ({
  nickname: look.nickname,
  bio: look.bio,
  avatar: look.avatar ? 'own' : 'global',
  banner: look.banner ? 'own' : 'global',
});

/** Changes when anything does, also a picture swapped for another, so a page that's out of date doesn't undo it. */
const versionOf = (look: BotLook) => createHash('sha256').update(JSON.stringify(look)).digest('hex');

/** A text as it's saved: empty is none, which wears the global one. */
const asOptionalText = (maxLength: number) => (value: unknown) => {
  const text = orNull(asText(maxLength))(value)?.trim();
  return text || null;
};

function asPictureChoice(value: unknown): BotLookPictureChoice {
  if (value === 'global' || value === 'own') return value;
  return { upload: asText(MAX_UPLOAD_ID)(asFields(value).upload) };
}

function asBotLookSettings(value: unknown): BotLookSettings {
  const sent = asFields(value);
  return {
    nickname: asOptionalText(BotLookLimits.nickname)(sent.nickname),
    bio: asOptionalText(BotLookLimits.bio)(sent.bio),
    avatar: asPictureChoice(sent.avatar),
    banner: asPictureChoice(sent.banner),
  };
}

const ERRORS: Record<BotLookProblem, ApiErrorCode> = {
  tooSoon: 'lookTooSoon',
  nicknamePermission: 'nicknamePermission',
  notPicture: 'notPicture',
  tooBig: 'uploads',
  refused: 'lookRefused',
};

async function answerOf({ guild }: Access, look: BotLook): Promise<BotLookAnswer> {
  const user = guild.client.user;
  // The global banner only comes with the bot's own profile, which isn't sent when it connects
  const profile = user.banner === undefined ? await user.fetch() : user;
  return {
    settings: settingsOf(look),
    version: versionOf(look),
    pictures: { avatar: look.avatar, banner: look.banner },
    global: {
      name: profile.displayName,
      username: profile.tag,
      avatar: profile.displayAvatarURL({ size: 512 }),
      banner: profile.bannerURL({ size: 1024 }) ?? null,
      bio: (await readDescription()) || null,
    },
    limits: { nickname: BotLookLimits.nickname, bio: BotLookLimits.bio, picture: BotLookLimits.picture },
    canChangeNickname: canChangeNickname(guild),
  };
}

export const getBotLookPage = async (access: Access) => answerOf(access, await getBotLook(access.guild));

/** Note what changed in the server's history, pictures only as being another one, as their links say nothing. */
function noteChanges(access: Access, before: BotLook, changes: BotLookChanges) {
  const fields = (Object.keys(changes) as (keyof BotLookChanges)[]).map((key) => {
    const isPicture = BOT_LOOK_PICTURES.includes(key as 'avatar' | 'banner');
    const had = before[key];
    const has = changes[key];
    return {
      key,
      label: settingLabel('bot-look', key),
      before: had === null ? { kind: 'none' as const } : isPicture ? { kind: 'other' as const } : { kind: 'text' as const, value: had },
      after:
        has === null || has === undefined ? { kind: 'none' as const } : isPicture ? { kind: 'other' as const } : { kind: 'text' as const, value: String(has) },
    };
  });
  recordChange({ guildId: access.guild.id, area: 'bot-look', action: 'changed', fields });
}

/** Change the bot's look to what the page sends, with uploaded pictures, which are deleted again once Discord has them. */
export async function saveBotLookPage(access: Access, body: unknown): Promise<BotLookAnswer> {
  const { guild } = access;
  const input = asFields(body);
  const version = asText(64)(input.version);
  const settings = asBotLookSettings(input.settings);
  const before = await getBotLook(guild);
  if (versionOf(before) !== version) throw new ApiError('outdated');

  const changes: BotLookChanges = {};
  if (settings.nickname !== before.nickname) changes.nickname = settings.nickname;
  if (settings.bio !== before.bio) changes.bio = settings.bio;
  const uploads: string[] = [];
  for (const part of BOT_LOOK_PICTURES) {
    const choice = settings[part];
    if (choice === 'global') {
      if (before[part] !== null) changes[part] = null;
    } else if (choice !== 'own') {
      const file = await getMessageFile(guild.id, choice.upload);
      if (!file) throw new ApiError('upload');
      changes[part] = file.data;
      uploads.push(choice.upload);
    }
  }
  if (Object.keys(changes).length === 0) return answerOf(access, before);

  try {
    await changeBotLook(guild, changes);
  } catch (error) {
    if (error instanceof BotLookError) throw new ApiError(ERRORS[error.problem]);
    throw error;
  }
  noteChanges(access, before, changes);
  await Promise.all(uploads.map((id) => deleteMessageFile(guild.id, id)));
  return getBotLookPage(access);
}
