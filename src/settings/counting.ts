import { ChannelType, SnowflakeUtil, type PermissionsString } from 'discord.js';

import { getCounting, updateCounting } from 'database/counting';

import type { GuildCounting } from 'generated/prisma/client';
import { runCountingTask } from 'utility/counting/game';
import { countingChanges, LIVES, type CountingOptions } from 'utility/counting/settings';
import type { Translate } from 'utility/i18next';
import { createSettingsPanel } from 'utility/settings';

/** What the bot needs in the counting channel: read the numbers and catch up on them, reply, delete wrong numbers and react to milestones. */
export const COUNTING_CHANNEL_PERMISSIONS: PermissionsString[] = ['ViewChannel', 'ReadMessageHistory', 'SendMessages', 'ManageMessages', 'AddReactions'];

/** The value of the lives setting for unlimited lives, which is stored as null. */
const UNLIMITED = 'unlimited';

/** Change counting settings through the queue, so they can't change while a message is being checked. */
const update = (guildId: string, changes: Partial<CountingOptions>) =>
  runCountingTask(guildId, async () => {
    const counting = await getCounting(guildId);
    if (counting) await updateCounting(guildId, countingChanges(counting, changes, SnowflakeUtil.generate().toString()));
  });

export const countingSettings = createSettingsPanel<GuildCounting>({
  id: 'counting',
  title: (t) => t('counting.settings.title'),
  permissions: ['ManageChannels'],
  load: getCounting,
  notConfigured: (t) => t('counting.none'),
  tips: (t) => t('counting.tips', { returnObjects: true }),
  settings: [
    {
      type: 'boolean',
      key: 'enabled',
      defaultValue: true,
      label: (t) => t('counting.settings.enabled.label'),
      description: (t) => t('counting.settings.enabled.description'),
      get: (config) => config.enabled,
      set: (guildId, enabled) => update(guildId, { enabled }),
    },
    {
      type: 'channel',
      key: 'channel',
      channelTypes: [ChannelType.GuildText],
      required: true,
      botPermissions: COUNTING_CHANNEL_PERMISSIONS,
      label: (t) => t('counting.settings.channel.label'),
      description: (t) => t('counting.settings.channel.description'),
      get: (config) => config.channelId,
      set: async (guildId, channelId) => {
        if (channelId) await update(guildId, { channelId });
      },
    },
    {
      type: 'choice',
      key: 'lives',
      defaultValue: UNLIMITED,
      options: [
        { value: UNLIMITED, label: (t) => t('counting.settings.lives.unlimited') },
        ...LIVES.map((count) => ({
          value: String(count),
          label: (t: Translate) => (count === 1 ? t('counting.settings.lives.one') : t('counting.settings.lives.count', { count })),
        })),
      ],
      label: (t) => t('counting.settings.lives.label'),
      description: (t) => t('counting.settings.lives.description'),
      get: (config) => (config.maxLives === null ? UNLIMITED : String(config.maxLives)),
      set: (guildId, value) => update(guildId, { maxLives: value === UNLIMITED ? null : Number(value) }),
    },
    {
      type: 'boolean',
      key: 'regenerateLives',
      defaultValue: false,
      label: (t) => t('counting.settings.regenerateLives.label'),
      description: (t) => t('counting.settings.regenerateLives.description'),
      get: (config) => config.regenerateLives,
      set: (guildId, regenerateLives) => update(guildId, { regenerateLives }),
    },
    {
      type: 'boolean',
      key: 'allowMath',
      defaultValue: false,
      label: (t) => t('counting.settings.allowMath.label'),
      description: (t) => t('counting.settings.allowMath.description'),
      get: (config) => config.allowMath,
      set: (guildId, allowMath) => update(guildId, { allowMath }),
    },
    {
      type: 'boolean',
      key: 'milestoneReactions',
      defaultValue: false,
      label: (t) => t('counting.settings.milestoneReactions.label'),
      description: (t) => t('counting.settings.milestoneReactions.description'),
      get: (config) => config.milestoneReactions,
      set: (guildId, milestoneReactions) => update(guildId, { milestoneReactions }),
    },
    {
      type: 'boolean',
      key: 'publicLeaderboard',
      defaultValue: false,
      label: (t) => t('counting.settings.publicLeaderboard.label'),
      description: (t) => t('counting.settings.publicLeaderboard.description'),
      get: (config) => config.publicLeaderboard,
      set: (guildId, publicLeaderboard) => update(guildId, { publicLeaderboard }),
    },
  ],
});
