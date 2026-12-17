import type { Access } from 'api/access';
import { blockedPostChannels, checkOpenChannel, checkRoles } from 'api/checks';
import { asBoolean, asFields, asSlotContentInput, asSnowflake, asText, mapTexts, orNull } from 'api/content';
import { cardsAnswer } from 'api/cardsAnswer';
import { ApiError } from 'api/error';
import { createSettingsPage } from 'api/page';
import { checkedSlotContent } from 'api/slots';
import type { BirthdaysAnswer, BirthdaySettings } from 'api/types';
import { customMessagesOf } from 'api/welcome';

import { getOrCreateGuildBirthdayConfiguration, saveGuildBirthday } from 'database/birthday';
import { ensureGuild } from 'database/guild';

import { ANNOUNCEMENT_CHANNEL_PERMISSIONS } from 'settings/birthday';

import type { GuildBirthday } from 'generated/prisma/client';
import {
  BIRTHDAY_COLOR,
  BIRTHDAY_TEXT_ID,
  birthdayDefaultTexts,
  birthdayMessageOf,
  defaultBirthdayContent,
  storedBirthdayMessage,
} from 'utility/birthday/message';
import { DiscordLimits } from 'utility/discordLimits';
import { guildTranslate } from 'utility/i18next';
import { blocksOf } from 'utility/messages/content';
import { mentionsToNames, mentionTargets, namesToMentions } from 'utility/welcome/mentions';
import { placeholderValues } from 'utility/welcome/message';
import { ALL_PLACEHOLDERS, defaultAgeLine, filledPlaceholders, type PlaceholderValues } from 'utility/welcome/placeholders';

/** How long the line about the age can be. */
const MAX_LINE_LENGTH = 200;
/** Whose birthday the example is: someone who turns 21 today. */
const EXAMPLE_AGE = 21;

const asContent = asSlotContentInput({ slots: [], defaultTexts: [BIRTHDAY_TEXT_ID], hasMember: true, hasCards: true });

/** The settings as the page sends them, with everything in them checked except for whether they fit the server. */
export function asBirthdaySettings(value: unknown): BirthdaySettings {
  const sent = asFields(value);
  const content = asContent(sent.content);
  if (blocksOf(content).length === 0) throw new ApiError('empty');
  return {
    enabled: asBoolean(sent.enabled),
    channelId: orNull(asSnowflake)(sent.channelId),
    roleId: orNull(asSnowflake)(sent.roleId),
    content,
    // An empty line is the default one, as the message can leave it out altogether
    ageLine: orNull(asText(MAX_LINE_LENGTH))(sent.ageLine)?.trim() || null,
  };
}

const only = (roleId: string | null) => (roleId === null ? [] : [roleId]);

const page = createSettingsPage<GuildBirthday, BirthdaySettings>({
  async load(guildId) {
    await ensureGuild(guildId);
    return getOrCreateGuildBirthdayConfiguration(guildId);
  },
  settingsOf(config, { guild }) {
    const { content, ageLine } = birthdayMessageOf(config);
    return {
      enabled: config.enabled,
      channelId: config.channelId,
      roleId: config.roleId,
      content: mapTexts(content, mentionsToNames, guild),
      ageLine: ageLine && mentionsToNames(ageLine, mentionTargets(guild)),
    };
  },
  asSettings: asBirthdaySettings,
  check(access, settings, current) {
    checkOpenChannel(access.guild, settings.channelId, current.channelId, ANNOUNCEMENT_CHANNEL_PERMISSIONS);
    checkRoles(access, only(settings.roleId), only(current.roleId));
  },
  resolve: async (access, settings, current) => ({
    ...settings,
    content: await checkedSlotContent(access, settings.content, current.content, DiscordLimits.messageTextLength),
    ageLine: settings.ageLine && namesToMentions(settings.ageLine, mentionTargets(access.guild)),
  }),
  save: (guildId, { content, ageLine, ...settings }, { updatedAt }) =>
    saveGuildBirthday(guildId, { ...settings, message: storedBirthdayMessage({ content, ageLine }) }, updatedAt),
});

/** The birthday of whoever asks, as if it was today. */
export function birthdayExample(values: PlaceholderValues, line: string | null): PlaceholderValues {
  const today = new Date(values.now);
  const date = new Date(Date.UTC(today.getUTCFullYear() - EXAMPLE_AGE, today.getUTCMonth(), today.getUTCDate()));
  return { ...values, birthday: { date, age: EXAMPLE_AGE, line } };
}

async function withServer({ guild, member }: Access, saved: Awaited<ReturnType<typeof page.get>>): Promise<BirthdaysAnswer> {
  const t = guildTranslate(guild);
  const [customMessages, values] = await Promise.all([customMessagesOf(guild), placeholderValues(member, ALL_PLACEHOLDERS)]);
  return {
    ...saved,
    placeholders: filledPlaceholders(birthdayExample(values, saved.settings.ageLine), t),
    cards: cardsAnswer(['birthday'], t),
    customMessages,
    now: values.now,
    defaults: { content: defaultBirthdayContent(), texts: birthdayDefaultTexts(t), color: BIRTHDAY_COLOR, ageLine: defaultAgeLine(t) },
    limits: { line: MAX_LINE_LENGTH },
    blockedChannels: blockedPostChannels(guild, ANNOUNCEMENT_CHANNEL_PERMISSIONS),
  };
}

export const getBirthdays = async (access: Access) => withServer(access, await page.get(access));
export const saveBirthdays = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));
