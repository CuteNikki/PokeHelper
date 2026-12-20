import {
  BotLookError,
  BotLookLimits,
  canChangeNickname,
  changeBotLook,
  getBotLook,
  type BotLook,
  type BotLookChanges,
  type BotLookPicture,
} from 'utility/botLook';
import { createSettingsPanel, SettingsRefusal, type PictureSetting, type SettingsContext } from 'utility/settings';

/** Change the bot's look on the panel's server, turning what Discord doesn't take into a refusal the panel shows. */
async function change(context: SettingsContext, changes: BotLookChanges) {
  if (!context.guild) throw new Error('The bot look panel was used outside a server');
  try {
    await changeBotLook(context.guild, changes);
  } catch (error) {
    if (error instanceof BotLookError) throw new SettingsRefusal((t) => t(`botLook.problems.${error.problem}`));
    throw error;
  }
}

const pictureSetting = (part: BotLookPicture): PictureSetting<BotLook> => ({
  type: 'picture',
  key: part,
  label: (t) => t(`botLook.settings.${part}.label`),
  description: (t) => t(`botLook.settings.${part}.description`),
  none: (t) => t('botLook.settings.global'),
  clear: (t) => t('botLook.settings.useGlobal'),
  maxSize: BotLookLimits.picture,
  get: (look) => look[part],
  set: (_guildId, picture, context) => change(context, { [part]: picture }),
});

export const botLookSettings = createSettingsPanel<BotLook>({
  id: 'bot-look',
  title: (t) => t('botLook.settings.title'),
  permissions: ['ManageGuild'],
  load: async (_guildId, { guild }) => (guild ? getBotLook(guild) : null),
  notConfigured: (t) => t('botLook.settings.title'),
  header: (_look, { guild }, t) => (guild && !canChangeNickname(guild) ? t('settings.warning', { warning: t('botLook.settings.nicknamePermission') }) : null),
  tips: (t) => t('botLook.tips', { returnObjects: true }),
  history: { area: 'bot-look' },
  settings: [
    pictureSetting('avatar'),
    pictureSetting('banner'),
    {
      type: 'text',
      key: 'nickname',
      maxLength: BotLookLimits.nickname,
      label: (t) => t('botLook.settings.nickname.label'),
      description: (t) => t('botLook.settings.nickname.description'),
      get: (look) => look.nickname,
      set: (_guildId, nickname, context) => change(context, { nickname }),
    },
    {
      type: 'text',
      key: 'bio',
      maxLength: BotLookLimits.bio,
      paragraph: true,
      label: (t) => t('botLook.settings.bio.label'),
      description: (t) => t('botLook.settings.bio.description'),
      get: (look) => look.bio,
      set: (_guildId, bio, context) => change(context, { bio }),
    },
  ],
});

/** Everything back to the global look, which is what resetting the bot look does. */
export const GLOBAL_LOOK: Required<BotLookChanges> = { nickname: null, bio: null, avatar: null, banner: null };

/** Whether the bot has anything of its own on a server, which there's something to reset of then. */
export const hasOwnLook = (look: BotLook) => Object.values(look).some((value) => value !== null);
