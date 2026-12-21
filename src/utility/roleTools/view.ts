import { setTimeout as wait } from 'node:timers/promises';

import { ActionRowBuilder, bold, ButtonBuilder, ButtonStyle, ContainerBuilder, type Guild, roleMention, TextDisplayBuilder } from 'discord.js';
import type { ButtonInteraction } from 'discord.js';

import { MINUTE, SECOND } from 'utility/duration';
import { buttonIcon } from 'utility/emojis';
import { getTranslate, type Translate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { createResponse, quietMessageOf, type ResponsePayload } from 'utility/response';
import type { RoleJob } from 'utility/roleTools/job';
import { cancelId, describeTarget, refreshId } from 'utility/roleTools/targets';
import { type ResponseKind, ThemeColors } from 'utility/theme';

/** How often the message of a running job is updated. */
const UPDATE_EVERY = 5 * SECOND;
/** How long after a button the bot can still change its message. Discord allows 15 minutes, less some for the last update. */
const WATCH_FOR = 14 * MINUTE;

const KINDS: Record<RoleJob['status'], ResponseKind> = { running: 'info', done: 'success', cancelled: 'warning', stopped: 'error' };

/** Why a job stopped early, as a sentence. */
const stopText = (job: RoleJob, t: Translate) => {
  if (!job.stopReason) return null;
  if (job.stopReason === 'missing' || job.stopReason === 'refused') return t(`roleTools.stopped.${job.stopReason}`);
  return t('roleTools.stopped.problem', { reason: t(`settings.role.${job.stopReason}`) });
};

/** The lines about how a job is going or went, without who it's about. */
function resultLines(job: RoleJob, t: Translate): (string | null)[] {
  return [
    job.status === 'running' ? t('roleTools.progress', { handled: job.handled, total: job.total }) : null,
    job.status === 'running' ? null : t(`roleTools.${job.change.action}.changed`, { changed: job.changed, total: job.total }),
    job.failed > 0 ? t('roleTools.failed', { failed: job.failed }) : null,
    stopText(job, t),
    job.status === 'done' && job.failed > 0 ? t('roleTools.tryAgain') : null,
    job.status === 'cancelled' ? t('roleTools.kept') : null,
  ];
}

/**
 * How far a job is, or how it went once it's over.
 * @param paused Whether the message can't follow it anymore, until someone presses Refresh.
 */
export function renderJob(job: RoleJob, t: Translate, paused = false): ResponsePayload {
  const { action, roleId } = job.change;
  const lines = [
    t(`roleTools.${action}.${job.status}`, { role: roleMention(roleId) }),
    t('roleTools.who', { who: describeTarget(job.change, t) }),
    ...resultLines(job, t),
    job.status === 'running' ? t(paused ? 'roleTools.paused' : 'roleTools.background') : null,
  ];
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors[KINDS[job.status]])
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.filter(Boolean).join('\n')));
  if (job.status === 'running') {
    const row = new ActionRowBuilder<ButtonBuilder>();
    if (paused) {
      row.addComponents(
        new ButtonBuilder().setCustomId(refreshId(job.id)).setLabel(t('roleTools.refresh')).setEmoji(buttonIcon('refresh-cw')).setStyle(ButtonStyle.Secondary),
      );
    }
    row.addComponents(new ButtonBuilder().setCustomId(cancelId(job.id)).setLabel(t('roleTools.cancel')).setStyle(ButtonStyle.Danger));
    container.addActionRowComponents(row);
  }
  return quietMessageOf(container);
}

/** A job as a message in DMs, where mentions of roles don't work. */
export function renderJobDm(job: RoleJob, guild: Guild, t: Translate): ResponsePayload {
  const role = bold(guild.roles.cache.get(job.change.roleId)?.name ?? t('roleTools.deletedRole'));
  const lines = [t(`roleTools.${job.change.action}.${job.status}`, { role }), t('roleTools.server', { server: guild.name }), ...resultLines(job, t)];
  return createResponse(lines.filter(Boolean).join('\n'), KINDS[job.status]);
}

/**
 * Keep the message a button is on showing how far a job is, until it's over or Discord doesn't let the bot change the message anymore.
 * When the job ends without a message following it, whoever started it is told by DM. The interaction has to be answered already.
 */
export async function watchJob(interaction: ButtonInteraction<'cached'>, job: RoleJob, t: Translate) {
  const until = interaction.createdTimestamp + WATCH_FOR;
  job.watchers++;
  try {
    while (job.status === 'running' && Date.now() < until) {
      await interaction.editReply(renderJob(job, t));
      await Promise.race([job.finished, wait(UPDATE_EVERY)]);
    }
    // Cancelled, it still finishes the member it's at
    if (job.status !== 'running') await job.finished;
    await interaction.editReply(renderJob(job, t, true));
  } catch (error) {
    // Dismissed, most likely, so the result comes by DM
    logger.debug(error, `Stopped showing the role job ${job.id}`);
    job.watchers--;
    return;
  }
  // Those that saw the end keep counting, so there's no DM on top
  if (job.status === 'running') job.watchers--;
}

/** Tell whoever started a job how it went, unless a message shows it already. */
export async function reportJob(job: RoleJob, guild: Guild, locale: string) {
  await job.finished;
  // Messages following it update a moment later, or notice they're gone
  await wait(UPDATE_EVERY);
  if (job.watchers > 0) return;
  const user = await guild.client.users.fetch(job.userId).catch(() => null);
  // Many don't take DMs, and the command shows how it went as well
  await user?.send(renderJobDm(job, guild, getTranslate(locale))).catch(() => null);
}
