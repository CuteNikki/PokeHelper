import { ChannelType } from 'discord.js';

import type { Access } from 'api/access';
import { blockedChannels, checkChannelFor } from 'api/checks';
import { asBoolean, asFields, asSnowflake, asText, asUniqueList } from 'api/content';
import { ApiError } from 'api/error';
import { createSettingsPage } from 'api/page';
import type { StickyAnswer, StickyPageSettings } from 'api/types';

import { getFeatureSwitches } from 'database/features';
import { getGuildStickies, MAX_STICKIES, saveSticky } from 'database/sticky';

import { guildTranslate } from 'utility/i18next';
import { addStickyChannel, MAX_STICKY_LENGTH, postStickyNow, removeSticky, runStickyTask, setStickiesEnabled, STICKY_CHANNEL_TYPES } from 'utility/sticky';
import { stickyPermissions } from 'utility/stickyModal';
import { mentionsToNames, mentionTargets, namesToMentions } from 'utility/welcome/mentions';

const THREAD_TYPES = new Set<ChannelType>([ChannelType.PublicThread, ChannelType.PrivateThread, ChannelType.AnnouncementThread]);
/** The channels the page offers, which leaves out threads: ones that already have a sticky message keep it. */
const PAGE_CHANNEL_TYPES = STICKY_CHANNEL_TYPES.filter((type) => !THREAD_TYPES.has(type));

const asStickies = asUniqueList(
  (value) => {
    const sent = asFields(value);
    const text = asText(MAX_STICKY_LENGTH)(sent.text).trim();
    // An empty one is taken out instead, which the page does by removing it
    if (!text) throw new ApiError('invalid');
    return { channelId: asSnowflake(sent.channelId), text };
  },
  MAX_STICKIES,
  ({ channelId }) => channelId,
);

/** The settings as the page sends them, with everything in them checked except for whether the server's channels fit. */
export function asStickySettings(value: unknown): StickyPageSettings {
  const sent = asFields(value);
  return { enabled: asBoolean(sent.enabled), stickies: asStickies(sent.stickies) };
}

interface Saved {
  enabled: boolean;
  stickies: { channelId: string; text: string }[];
}

const page = createSettingsPage<Saved, StickyPageSettings>({
  async load(guildId) {
    const [{ stickiesEnabled }, stickies] = await Promise.all([getFeatureSwitches(guildId), getGuildStickies(guildId)]);
    return { enabled: stickiesEnabled, stickies: stickies.map(({ channelId, text }) => ({ channelId, text })) };
  },
  settingsOf: ({ enabled, stickies }, { guild }) => {
    const targets = mentionTargets(guild);
    return { enabled, stickies: stickies.map(({ channelId, text }) => ({ channelId, text: mentionsToNames(text, targets) })) };
  },
  asSettings: (value) => asStickySettings(value),
  check({ guild }, { stickies }, current) {
    for (const { channelId } of stickies) {
      const isThere = current.stickies.some((sticky) => sticky.channelId === channelId);
      checkChannelFor(guild, channelId, isThere ? channelId : null, [...PAGE_CHANNEL_TYPES], stickyPermissions(false));
    }
  },
  resolve({ guild }, settings) {
    const targets = mentionTargets(guild);
    return Promise.resolve({ ...settings, stickies: settings.stickies.map((sticky) => ({ ...sticky, text: namesToMentions(sticky.text, targets) })) });
  },
  // The same as in Discord: a removed one is taken out of its channel, and a new or changed one is put at the bottom right away
  async save(guildId, { enabled, stickies }, saved, { guild }) {
    const before = new Map(saved.stickies.map(({ channelId, text }) => [channelId, text]));
    const kept = new Set(stickies.map(({ channelId }) => channelId));
    for (const channelId of before.keys()) {
      if (kept.has(channelId)) continue;
      const channel = guild.channels.cache.get(channelId);
      await runStickyTask(channelId, () => removeSticky(channelId, channel?.isTextBased() ? channel : undefined));
    }
    if (!enabled && saved.enabled) await setStickiesEnabled(guild.client, guildId, false);
    for (const { channelId, text } of stickies) {
      if (before.get(channelId) === text) continue;
      // There's room, as the removed ones are gone and the list can't be longer than the limit
      if (!(await saveSticky(guildId, channelId, text))) throw new ApiError('outdated');
      addStickyChannel(channelId);
      // Turned on now, all of them are posted below
      if (enabled && saved.enabled) await postStickyNow(guild.client, channelId, true);
    }
    if (enabled && !saved.enabled) await setStickiesEnabled(guild.client, guildId, true);
    return true;
  },
});

function withServer({ guild }: Access, saved: Awaited<ReturnType<typeof page.get>>): StickyAnswer {
  return {
    ...saved,
    limits: { stickies: MAX_STICKIES, text: MAX_STICKY_LENGTH },
    blockedChannels: blockedChannels(guild, [...PAGE_CHANNEL_TYPES], stickyPermissions(false)),
    label: mentionsToNames(guildTranslate(guild)('sticky.label'), mentionTargets(guild)),
    now: Date.now(),
  };
}

export const getStickies = async (access: Access) => withServer(access, await page.get(access));
export const saveStickies = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));
