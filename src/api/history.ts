import type { Access } from 'api/access';
import { getBirthdays } from 'api/birthdays';
import { asSnowflake, asText } from 'api/content';
import { getCountingSettings } from 'api/counting';
import { getCustomMessagePage } from 'api/customMessages';
import { getTagPage } from 'api/tags';
import { getGiveawayList, getGiveawayPage } from 'api/giveaways';
import { getLeveling } from 'api/leveling';
import { getLevelingMessages } from 'api/levelingMessages';
import { getRoundPage } from 'api/levelingRounds';
import { getLogSettings } from 'api/logs';
import { membersOf } from 'api/people';
import { getModmailSettings } from 'api/modmail';
import { getRoleMenuList, getRoleMenuPage } from 'api/roleMenus';
import { getStarboardSettings } from 'api/starboard';
import { getStickies } from 'api/sticky';
import { getSuggestionSettings } from 'api/suggestions';
import { getSocialAlertPage } from 'api/socialAlerts';
import { getStats } from 'api/statsChannels';
import { getTempVoice } from 'api/tempVoice';
import { getTicketPanelList, getTicketPanelPage, getTicketTypePage } from 'api/tickets';
import type { ChangeAction, ChangeEntryInfo, ChangeField, HistoryAnswer, LevelingMessagesAnswer } from 'api/types';
import { getWelcome } from 'api/welcome';

import { changeEntryFacets, listChangeEntries } from 'database/history';

import { settingLabel } from 'settings/index';

import { diffSettings, recordChange } from 'utility/history';
import { roundMessageLabel } from 'utility/leveling/messages';

/** How many changes a page of the history shows. */
const PAGE_SIZE = 20;
/** The longest name of a page, which a filter can have. */
const MAX_AREA = 40;

/** The settings of a page that are changed with one save, as the dashboard loads them. */
type Snapshot = (access: Access, id: string) => Promise<unknown>;

/** What's kept of an answer: its settings, leaving out what only helps the page, like limits and placeholders. */
const SETTINGS_PARTS = ['settings', 'messages', 'joinRoles'];

const settingsPart = (answer: unknown) => {
  const record = answer as Record<string, unknown>;
  return Object.fromEntries(SETTINGS_PARTS.filter((part) => part in record).map((part) => [part, record[part]]));
};

/** The pages whose saves are noted, by the part of the address after the server, with how to load what they save. */
const PAGES: Record<string, Snapshot> = {
  logs: getLogSettings,
  starboard: getStarboardSettings,
  suggestions: getSuggestionSettings,
  modmail: getModmailSettings,
  birthdays: getBirthdays,
  'sticky-messages': getStickies,
  'temporary-voice': getTempVoice,
  'stats-channels': getStats,
  counting: getCountingSettings,
  leveling: getLeveling,
  'leveling-messages': getLevelingMessages,
  giveaways: getGiveawayList,
  'role-menus': getRoleMenuList,
  tickets: getTicketPanelList,
  welcome: getWelcome,
};

/** Things a server has several of, by their page, with how to load one. */
const ITEMS: Record<string, Snapshot> = {
  'role-menus': getRoleMenuPage,
  giveaways: getGiveawayPage,
  tickets: getTicketPanelPage,
  'ticket-types': getTicketTypePage,
  messages: getCustomMessagePage,
  tags: getTagPage,
  'leveling-rounds': getRoundPage,
  'social-alerts': getSocialAlertPage,
};

/** The name of one of several things, as it's listed. */
export function itemNameOf(answer: unknown): string | null {
  const { shownName, settings } = answer as { shownName?: string; settings?: { name?: string; prize?: string } };
  return shownName ?? settings?.name ?? settings?.prize ?? null;
}

/**
 * Save something from the dashboard and note what changed in the server's history: the page's settings are loaded before and compared with
 * what the save answers. Other changes, like deleting something, are noted where
 * they're done, as Discord does them too.
 */
export async function withHistory(
  access: Access,
  method: string,
  page: string | undefined,
  action: string | undefined,
  step: string | undefined,
  run: () => Promise<unknown>,
) {
  if (method !== 'PUT' || !page || step) return run();
  const snapshot = action ? ITEMS[page] : PAGES[page];
  if (!snapshot) return run();
  const before = await snapshot(access, action ?? '').catch(() => null);
  const after = await run();
  if (before) {
    const fields = diffSettings(access.guild, settingsPart(before), settingsPart(after));
    recordChange({
      guildId: access.guild.id,
      area: page,
      action: 'changed',
      item: action ? itemNameOf(after) : null,
      fields: fields.map(withoutSettingsKey).map(named(page)).map(namedByRound(after)),
    });
  }
  return after;
}

/** Settings are under settings in most answers, which says nothing, so it's left out of where a field is. */
const withoutSettingsKey = (field: ChangeField): ChangeField => ({ ...field, key: field.key.replace(/^settings\./, '') });

/** A changed field with the name the settings panel in Discord gives it, where there's one. */
const named =
  (page: string) =>
  (field: ChangeField): ChangeField => ({ ...field, label: field.label ?? settingLabel(page, field.key) });

/** The winners' announcements by the name of their round, as its ID says nothing. */
const namedByRound =
  (answer: unknown) =>
  (field: ChangeField): ChangeField => {
    const [, key, part] = field.key.split('.');
    const round = (answer as Partial<LevelingMessagesAnswer>).rounds?.find(({ id }) => id === key);
    return round && part ? { ...field, label: roundMessageLabel(round, part) } : field;
  };

const asPage = (value: string | null) => {
  const page = Number(value ?? 1);
  // Not past what the database can skip, like 1e308
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
};

/** A page of the server's history, newest first, for one page of settings or person, or all of them. Pages count from 1. */
export async function getHistory(access: Access, area: string | null, user: string | null, requestedPage: string | null): Promise<HistoryAnswer> {
  const { guild } = access;
  const filter = { area: area ? asText(MAX_AREA)(area) : null, userId: user ? asSnowflake(user) : null };
  const facets = await changeEntryFacets(guild.id);
  const list = async (page: number) => ({ page, ...(await listChangeEntries(guild.id, filter, (page - 1) * PAGE_SIZE, PAGE_SIZE)) });
  // A page past the end shows the last one, like the other lists
  const first = await list(asPage(requestedPage));
  const last = Math.max(1, Math.ceil(first.total / PAGE_SIZE));
  const { entries, total, page } = first.page > last ? await list(last) : first;
  return {
    entries: entries.map((entry): ChangeEntryInfo => ({
      id: entry.id,
      userId: entry.userId,
      source: entry.source as ChangeEntryInfo['source'],
      area: entry.area,
      action: entry.action as ChangeAction,
      item: entry.item,
      fields: entry.fields as unknown as ChangeField[],
      createdAt: entry.createdAt.getTime(),
    })),
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    ...filter,
    areas: facets.areas,
    people: await membersOf(guild, facets.userIds),
  };
}
