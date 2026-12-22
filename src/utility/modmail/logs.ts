import { type AnyThreadChannel, ContainerBuilder, type Guild, TextDisplayBuilder, userMention } from 'discord.js';

import type { GuildModmail, ModmailTalk } from 'database/modmail';

import { guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { logFailure, quietMessageOf } from 'utility/response';
import { missingBotPermissions } from 'utility/settings';
import { type ResponseKind, ThemeColors } from 'utility/theme';
import { TICKET_LOG_PERMISSIONS } from 'utility/tickets/access';
import { makeTranscriptFiles, transcriptFileComponents } from 'utility/tickets/transcript';
import { formatLongDuration } from 'utility/welcome/placeholders';

type LogConfig = Pick<GuildModmail, 'logChannelId'> | null;

/** Post in modmail's log channel. Nothing happens without one, or where the bot can't post, which the settings warn about. Never pings. */
export async function postInModmailLog(
  guild: Guild,
  config: LogConfig,
  content: string,
  kind: ResponseKind,
  files: Awaited<ReturnType<typeof makeTranscriptFiles>>['files'] = [],
) {
  const channel = config?.logChannelId ? guild.channels.cache.get(config.logChannelId) : null;
  if (!channel?.isSendable() || missingBotPermissions(guild, channel.id, TICKET_LOG_PERMISSIONS).length > 0) return;
  const container = new ContainerBuilder().setAccentColor(ThemeColors[kind]).addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
  if (files.length > 0) container.addFileComponents(transcriptFileComponents(files));
  await channel.send({ ...quietMessageOf(container), files }).catch(logFailure(`Failed to post a modmail log in channel ${channel.id} of guild ${guild.id}`));
}

/** Post a closed conversation in the log channel, with its transcript. */
export async function postTalkLog(guild: Guild, config: LogConfig, talk: ModmailTalk, thread: AnyThreadChannel | null, notice: string) {
  // The transcript takes a while, so it's only made for a channel to put it in
  if (!config?.logChannelId) return;
  const t = guildTranslate(guild);
  const user = guild.client.users.cache.get(talk.userId);
  const transcript = thread
    ? await makeTranscriptFiles(
        thread,
        {
          name: `modmail-${talk.number}`,
          title: t('modmail.log.transcript', { number: talk.number, server: guild.name }),
          details: [[t('modmail.log.member'), user ? `${user.displayName} (@${user.username})` : talk.userId]],
          from: talk,
          // Members write through the bot's webhook, so what's posted there is a person's
          isBot: (message) => message.author.bot && !message.webhookId,
        },
        t,
      ).catch((error: unknown) => {
        logger.error(error, `Failed to make the transcript of modmail #${talk.number} in guild ${guild.id}`);
        return null;
      })
    : null;
  const duration = formatLongDuration(Date.now() - talk.createdAt.getTime(), t);
  const about = t('modmail.log.closed', { number: talk.number, user: userMention(talk.userId), duration });
  await postInModmailLog(guild, config, `${about}\n${notice}`, 'warning', transcript?.files ?? []);
}
