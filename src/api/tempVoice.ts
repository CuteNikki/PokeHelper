import { ChannelType } from 'discord.js';

import type { Access } from 'api/access';
import { blockedChannels, checkChannelFor } from 'api/checks';
import { asBoolean, asFields, asSnowflake, asText, asUniqueList, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { createSettingsPage } from 'api/page';
import type { TempVoiceAnswer, TempVoicePageSettings } from 'api/types';

import { getFeatureSwitches, setFeatureSwitch } from 'database/features';
import { ensureGuild } from 'database/guild';
import { getGuildTempVoiceChannelIds, getTempVoiceCreators, saveTempVoiceCreators, type TempVoiceCreator } from 'database/tempVoice';

import { JOIN_CHANNEL_PERMISSIONS, MAX_PREFIX_LENGTH, MAX_TEMP_VOICE_CREATORS } from 'settings/tempVoice';

import { missingServerPermissions, TEMP_VOICE_PERMISSIONS } from 'utility/tempVoice/channel';

/** The longest ID of a join channel, which is made up by the page for new ones. */
const MAX_ID_LENGTH = 40;

const asCreators = asUniqueList(
  (value) => {
    const sent = asFields(value);
    return {
      id: asText(MAX_ID_LENGTH)(sent.id),
      enabled: asBoolean(sent.enabled),
      channelId: asSnowflake(sent.channelId),
      categoryId: orNull(asSnowflake)(sent.categoryId),
      // Kept as typed, so a space at the end separates it from the name
      prefix: asText(MAX_PREFIX_LENGTH)(sent.prefix),
    };
  },
  MAX_TEMP_VOICE_CREATORS,
  ({ channelId }) => channelId,
);

/** The settings as the page sends them, with everything in them checked except for whether the server's channels fit. */
export function asTempVoiceSettings(value: unknown): TempVoicePageSettings {
  const sent = asFields(value);
  const creators = asCreators(sent.creators);
  if (new Set(creators.map(({ id }) => id)).size < creators.length) throw new ApiError('invalid');
  return { enabled: asBoolean(sent.enabled), creators };
}

interface Saved {
  enabled: boolean;
  creators: TempVoiceCreator[];
  /** People's own channels, which can't be join channels. */
  temporary: string[];
}

const page = createSettingsPage<Saved, TempVoicePageSettings>({
  async load(guildId) {
    const [{ tempVoiceEnabled }, creators, temporary] = await Promise.all([
      getFeatureSwitches(guildId),
      getTempVoiceCreators(guildId),
      getGuildTempVoiceChannelIds(guildId),
    ]);
    return { enabled: tempVoiceEnabled, creators, temporary };
  },
  settingsOf: ({ enabled, creators }) => ({
    enabled,
    creators: creators.map((creator) => ({
      id: creator.id,
      enabled: creator.enabled,
      channelId: creator.channelId,
      categoryId: creator.categoryId,
      prefix: creator.namePrefix,
    })),
  }),
  asSettings: asTempVoiceSettings,
  check({ guild }, { creators }, current) {
    for (const { id, channelId, categoryId } of creators) {
      const before = current.creators.find((creator) => creator.id === id);
      checkChannelFor(guild, channelId, before?.channelId ?? null, [ChannelType.GuildVoice], JOIN_CHANNEL_PERMISSIONS);
      checkChannelFor(guild, categoryId, before?.categoryId ?? null, [ChannelType.GuildCategory], TEMP_VOICE_PERMISSIONS);
    }
  },
  async save(guildId, { enabled, creators }, saved) {
    if (creators.some(({ channelId }) => saved.temporary.includes(channelId))) throw new ApiError('channel');
    await ensureGuild(guildId);
    const isSaved = await saveTempVoiceCreators(
      guildId,
      creators.map(({ prefix, ...creator }) => ({ ...creator, namePrefix: prefix })),
      saved.creators,
    );
    if (isSaved && enabled !== saved.enabled) await setFeatureSwitch(guildId, 'tempVoiceEnabled', enabled);
    return isSaved;
  },
});

async function withServer({ guild }: Access, saved: Awaited<ReturnType<typeof page.get>>): Promise<TempVoiceAnswer> {
  return {
    ...saved,
    limits: { creators: MAX_TEMP_VOICE_CREATORS, prefix: MAX_PREFIX_LENGTH },
    blockedChannels: blockedChannels(guild, [ChannelType.GuildVoice], JOIN_CHANNEL_PERMISSIONS),
    temporaryChannels: await getGuildTempVoiceChannelIds(guild.id),
    blockedCategories: blockedChannels(guild, [ChannelType.GuildCategory], TEMP_VOICE_PERMISSIONS),
    canUseServer: missingServerPermissions(guild).length === 0,
  };
}

export const getTempVoice = async (access: Access) => withServer(access, await page.get(access));
export const saveTempVoice = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));
