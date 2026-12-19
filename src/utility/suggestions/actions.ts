import { type Guild, messageLink } from 'discord.js';

import {
  countSuggestionVotes,
  deleteSuggestions,
  getGuildSuggestions,
  getSuggestion,
  getSuggestionsWithStatus,
  setSuggestionStatus,
  type Suggestion,
  type SuggestionStatus,
} from 'database/suggestions';

import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { KeyedQueue } from 'utility/queue';
import { buildStatusDm, buildSuggestionMessage } from 'utility/suggestions/message';
import { diffSettings, recordChange } from 'utility/history';

/**
 * What staff do to suggestions, from a post's buttons, the list in Discord or the dashboard, done the same way from all of them.
 * Changes to one suggestion wait for each other, so votes and statuses at once don't undo each other on the post.
 */
export const suggestionQueue = new KeyedQueue();

/** How many messages Discord deletes at once, and only ones younger than two weeks. */
const BULK_DELETE_LIMIT = 100;

/** Edit a suggestion's post to show what it is now. A post that's gone is left alone, as deleting it forgets the suggestion. */
export async function refreshPost(guild: Guild, suggestion: Suggestion) {
  if (!suggestion.messageId) return;
  const channel = guild.channels.cache.get(suggestion.channelId);
  if (!channel?.isTextBased()) return;
  const message = await channel.messages.fetch(suggestion.messageId).catch(() => null);
  if (!message) return;
  await message.edit(buildSuggestionMessage(suggestion, await countSuggestionVotes(suggestion.id), guildTranslate(guild)));
}

/** Tell the author their suggestion has a new status, in their DMs, in the server's language. Someone who doesn't take DMs isn't told. */
async function sendStatusDm(guild: Guild, suggestion: Suggestion) {
  const url = suggestion.messageId ? messageLink(suggestion.channelId, suggestion.messageId, guild.id) : null;
  const user = await guild.client.users.fetch(suggestion.authorId).catch(() => null);
  await user
    ?.send(buildStatusDm(suggestion, guild.name, url, guildTranslate(guild)))
    .catch((error: unknown) => logger.debug(error, `Couldn't tell ${suggestion.authorId} about suggestion #${suggestion.number}`));
}

/**
 * Give a suggestion a status and reason, update its post, and tell the author if it changed and the server wants them told. The saved
 * suggestion, or null if it was deleted meanwhile.
 */
export async function changeSuggestionStatus(guild: Guild, suggestionId: string, status: SuggestionStatus, reason: string | null, byId: string) {
  const result = await suggestionQueue.run(suggestionId, async () => {
    // Compared with what it was right before, not when staff opened it, as others can have changed it meanwhile
    const before = await getSuggestion(suggestionId);
    if (!before || before.guildId !== guild.id) return null;
    const saved = await setSuggestionStatus(suggestionId, status, reason, byId);
    await refreshPost(guild, saved).catch((error: unknown) =>
      logger.warn(error, `Couldn't update the post of suggestion #${saved.number} in guild ${saved.guildId}`),
    );
    return { saved, before, changed: saved.status !== before.status || saved.reason !== before.reason };
  });
  if (!result) return null;
  const { before, saved } = result;
  recordChange({
    guildId: guild.id,
    area: 'suggestions',
    action: 'changed',
    item: `#${saved.number}`,
    fields: diffSettings(guild, { status: before.status, reason: before.reason }, { status: saved.status, reason: saved.reason }),
  });

  const config = await getGuildSuggestions(guild.id);
  if (result.changed && status !== 'pending' && config?.dmAuthor && result.saved.authorId !== byId) await sendStatusDm(guild, result.saved);
  return result.saved;
}

/** Delete the posts of suggestions, and their threads: many at once where Discord lets it, and the rest one by one. */
async function deletePosts(guild: Guild, suggestions: Suggestion[]) {
  const byChannel = Map.groupBy(
    suggestions.filter((suggestion) => suggestion.messageId),
    (suggestion) => suggestion.channelId,
  );
  for (const [channelId, inChannel] of byChannel) {
    const channel = guild.channels.cache.get(channelId);
    if (!channel?.isTextBased()) continue;
    const ids = inChannel.map((suggestion) => suggestion.messageId!);
    const left = new Set(ids);
    if ('bulkDelete' in channel) {
      for (let start = 0; start < ids.length; start += BULK_DELETE_LIMIT) {
        // Leaves out the ones older than two weeks, which are deleted one by one below
        const deleted = await channel.bulkDelete(ids.slice(start, start + BULK_DELETE_LIMIT), true).catch(() => null);
        for (const id of deleted?.keys() ?? []) left.delete(id);
      }
    }
    for (const id of left) {
      await channel.messages.delete(id).catch((error: unknown) => logger.debug(error, `Couldn't delete suggestion post ${id}`));
    }
  }
  for (const suggestion of suggestions) {
    if (!suggestion.threadId) continue;
    const thread = await guild.channels.fetch(suggestion.threadId).catch(() => null);
    await thread?.delete().catch((error: unknown) => logger.debug(error, `Couldn't delete the thread of suggestion #${suggestion.number}`));
  }
}

/** How many suggestion numbers the history names at most when several are deleted at once. */
const MAX_NAMED = 10;

/** Suggestions by their numbers, like #3, #7, for the history. */
function numbersOf(suggestions: Suggestion[]) {
  const numbers = suggestions.map((suggestion) => `#${suggestion.number}`);
  return numbers.length > MAX_NAMED ? `${numbers.slice(0, MAX_NAMED).join(', ')}, …` : numbers.join(', ');
}

/**
 * Delete suggestions with their votes, and their posts and threads too, unless the posts are kept, whose buttons then say it's gone.
 * Forgotten before the posts are deleted, so deleting them doesn't look like a post deleted by hand. How many were deleted.
 */
export async function removeSuggestions(guild: Guild, suggestions: Suggestion[], withPosts: boolean) {
  const count = await deleteSuggestions(
    guild.id,
    suggestions.map((suggestion) => suggestion.id),
  );
  if (count > 0) recordChange({ guildId: guild.id, area: 'suggestions', action: 'deleted', item: numbersOf(suggestions) });
  if (withPosts) await deletePosts(guild, suggestions);
  return count;
}

/** Delete all of a server's suggestions with a status, like the denied ones. How many were deleted. */
export const removeSuggestionsWithStatus = async (guild: Guild, status: SuggestionStatus, withPosts: boolean) =>
  removeSuggestions(guild, await getSuggestionsWithStatus(guild.id, status), withPosts);
