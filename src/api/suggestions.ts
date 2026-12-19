import { messageLink } from 'discord.js';

import type { Access } from 'api/access';
import { blockedPostChannels, checkKnownRoles, checkOpenChannel } from 'api/checks';
import { asBoolean, asFields, asOneOf, asSnowflake, asText, asUniqueList, orNull } from 'api/content';
import { ApiError } from 'api/error';
import { createSettingsPage } from 'api/page';
import { peopleOf } from 'api/people';
import type {
  SuggestionAnswer,
  SuggestionListAnswer,
  SuggestionsAnswer,
  SuggestionsDeletedAnswer,
  SuggestionSettings,
  SuggestionStatusInput,
  SuggestionSummary,
} from 'api/types';

import {
  countSuggestionsByStatus,
  countSuggestionVotes,
  countVotesOf,
  getGuildSuggestion,
  getOrCreateGuildSuggestions,
  listSuggestions,
  saveGuildSuggestions,
  type GuildSuggestions,
  type Suggestion,
  type SuggestionVotes,
} from 'database/suggestions';

import { MAX_STAFF_ROLES } from 'settings/suggestions';

import { clampPage } from 'utility/pagination';
import { changeSuggestionStatus, removeSuggestions, removeSuggestionsWithStatus } from 'utility/suggestions/actions';
import { MAX_REASON_LENGTH, SUGGESTION_LIMIT_HOURS, SUGGESTION_LIMITS, SUGGESTION_STATUSES, suggestionChannelPermissions } from 'utility/suggestions/message';

const asIds = asUniqueList(asSnowflake, MAX_STAFF_ROLES, (id) => id);

const asNumberOf =
  (options: readonly number[]) =>
  (value: unknown): number => {
    if (typeof value !== 'number' || !options.includes(value)) throw new ApiError('invalid');
    return value;
  };

/** The settings as the page sends them, with everything in them checked except for whether the server's channels and roles fit. */
export function asSuggestionSettings(value: unknown): SuggestionSettings {
  const sent = asFields(value);
  return {
    enabled: asBoolean(sent.enabled),
    channelId: orNull(asSnowflake)(sent.channelId),
    threads: asBoolean(sent.threads),
    anonymous: asBoolean(sent.anonymous),
    dmAuthor: asBoolean(sent.dmAuthor),
    staffRoles: asIds(sent.staffRoles),
    limitCount: orNull(asNumberOf(SUGGESTION_LIMITS))(sent.limitCount),
    limitHours: asNumberOf(SUGGESTION_LIMIT_HOURS)(sent.limitHours),
  };
}

const page = createSettingsPage<GuildSuggestions, SuggestionSettings>({
  load: getOrCreateGuildSuggestions,
  settingsOf: ({ enabled, channelId, threads, anonymous, dmAuthor, staffRoleIds, limitCount, limitHours }) => ({
    enabled,
    channelId,
    threads,
    anonymous,
    dmAuthor,
    staffRoles: staffRoleIds,
    limitCount,
    limitHours,
  }),
  asSettings: asSuggestionSettings,
  check({ guild }, settings, current) {
    // Threads need more, which the page warns about, as they can be turned on and off after
    checkOpenChannel(guild, settings.channelId, current.channelId, suggestionChannelPermissions(false));
    checkKnownRoles(guild, settings.staffRoles, current.staffRoles);
  },
  save: (guildId, { staffRoles, ...settings }, { updatedAt }) => saveGuildSuggestions(guildId, { ...settings, staffRoleIds: staffRoles }, updatedAt),
});

const withServer = ({ guild }: Access, saved: Awaited<ReturnType<typeof page.get>>): SuggestionsAnswer => ({
  ...saved,
  limits: { staffRoles: MAX_STAFF_ROLES, counts: SUGGESTION_LIMITS, hours: SUGGESTION_LIMIT_HOURS },
  blockedChannels: blockedPostChannels(guild, suggestionChannelPermissions(false)),
  noThreadChannels: blockedPostChannels(guild, suggestionChannelPermissions(true)),
});

export const getSuggestionSettings = async (access: Access) => withServer(access, await page.get(access));
export const saveSuggestionSettings = async (access: Access, body: unknown) => withServer(access, await page.put(access, body));

// The list and single suggestions

/** How many suggestions a page of the list on the dashboard shows. */
const LIST_PAGE_SIZE = 10;

const asStatus = asOneOf(SUGGESTION_STATUSES);

const summaryOf = (suggestion: Suggestion, votes: SuggestionVotes): SuggestionSummary => ({
  id: suggestion.id,
  number: suggestion.number,
  text: suggestion.text,
  status: suggestion.status,
  authorId: suggestion.authorId,
  anonymous: suggestion.anonymous,
  createdAt: suggestion.createdAt.getTime(),
  votes,
});

/** A page of the server's suggestions, newest first, all of them or the ones with a status. Pages count from 1 here, like on the page. */
export async function getSuggestionList({ guild }: Access, status: string | null, requestedPage: string | null): Promise<SuggestionListAnswer> {
  const filter = status === null ? null : asStatus(status);
  const counts = await countSuggestionsByStatus(guild.id);
  const total = filter ? counts[filter] : Object.values(counts).reduce((sum, count) => sum + count, 0);
  const { page, pages } = clampPage(Number(requestedPage ?? 1) - 1, total, LIST_PAGE_SIZE);
  const { suggestions } = await listSuggestions(guild.id, filter, page * LIST_PAGE_SIZE, LIST_PAGE_SIZE);
  const [votes, people] = await Promise.all([
    countVotesOf(suggestions.map((suggestion) => suggestion.id)),
    peopleOf(
      guild,
      suggestions.map((suggestion) => suggestion.authorId),
    ),
  ]);
  return {
    suggestions: suggestions.map((suggestion) => summaryOf(suggestion, votes.get(suggestion.id) ?? { up: 0, down: 0 })),
    status: filter,
    counts,
    total,
    page: page + 1,
    pages,
    statuses: SUGGESTION_STATUSES,
    people,
  };
}

/** Delete all suggestions with a status, with their posts unless `post` is `keep`. */
export async function removeSuggestionsHere({ guild }: Access, status: string | null, post: string | null): Promise<SuggestionsDeletedAnswer> {
  if (post !== null && post !== 'keep') throw new ApiError('invalid');
  return { deleted: await removeSuggestionsWithStatus(guild, asStatus(status), post !== 'keep') };
}

async function load(guildId: string, suggestionId: string) {
  const suggestion = await getGuildSuggestion(guildId, suggestionId);
  if (!suggestion) throw new ApiError('notFound');
  return suggestion;
}

async function answerOf({ guild }: Access, suggestion: Suggestion): Promise<SuggestionAnswer> {
  const [votes, people] = await Promise.all([
    countSuggestionVotes(suggestion.id),
    peopleOf(guild, [suggestion.authorId, ...(suggestion.statusById ? [suggestion.statusById] : [])]),
  ]);
  return {
    ...summaryOf(suggestion, votes),
    reason: suggestion.reason,
    statusById: suggestion.statusById,
    statusAt: suggestion.statusAt?.getTime() ?? null,
    channelId: suggestion.channelId,
    url: suggestion.messageId ? messageLink(suggestion.channelId, suggestion.messageId, guild.id) : null,
    threadId: suggestion.threadId,
    statuses: SUGGESTION_STATUSES,
    limits: { reason: MAX_REASON_LENGTH },
    people,
  };
}

export const getSuggestionPage = async (access: Access, suggestionId: string) => answerOf(access, await load(access.guild.id, suggestionId));

export function asSuggestionStatusInput(value: unknown): SuggestionStatusInput {
  const sent = asFields(value);
  // Empty is no reason, like in the popup in Discord
  const reason = orNull(asText(MAX_REASON_LENGTH))(sent.reason)?.trim() || null;
  return { status: asStatus(sent.status), reason };
}

/** Give a suggestion a status and reason, like from its post in Discord: its post shows it, and the author is told if the server wants that. */
export async function saveSuggestionStatus(access: Access, suggestionId: string, body: unknown): Promise<SuggestionAnswer> {
  const { status, reason } = asSuggestionStatusInput(body);
  await load(access.guild.id, suggestionId);
  const saved = await changeSuggestionStatus(access.guild, suggestionId, status, reason, access.member.id);
  if (!saved) throw new ApiError('notFound');
  return answerOf(access, saved);
}

/** Delete a suggestion with its votes, and its post and thread unless `post` is `keep`. */
export async function removeSuggestionHere({ guild }: Access, suggestionId: string, post: string | null): Promise<null> {
  if (post !== null && post !== 'keep') throw new ApiError('invalid');
  await removeSuggestions(guild, [await load(guild.id, suggestionId)], post !== 'keep');
  return null;
}
