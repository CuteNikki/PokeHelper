import {
  ApplicationIntegrationType,
  type ChatInputCommandInteraction,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  roleMention,
  SlashCommandBuilder,
  type SlashCommandRoleOption,
  userMention,
} from 'discord.js';

import { Command } from 'classes/base/command';

import { buildQuestion } from 'utility/confirm';
import { getTranslate, guildTranslate } from 'utility/i18next';
import { logger } from 'utility/logger';
import { loadAllMembers } from 'utility/members';
import { createResponse, replaceWithError, sendError } from 'utility/response';
import { getRunningJob } from 'utility/roleTools/job';
import { MAX_PICKED, pickMembers } from 'utility/roleTools/random';
import { changeRefusal } from 'utility/roleTools/refusal';
import { BACK_OUT_ID, describeTarget, findMembers, type RoleAction, type RoleChange, type RoleTarget, startId } from 'utility/roleTools/targets';
import { renderJob } from 'utility/roleTools/view';

const withOption = (option: SlashCommandRoleOption) => option.setName('with').setDescription('Only members who have this role');

/** Pick random members with a role, or give a role to many members at once, or take it from them. */
export default new Command({
  data: new SlashCommandBuilder()
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .setName('role')
    .setDescription('Pick random members with a role, or change a role for many members at once')
    .addSubcommand((cmd) =>
      cmd
        .setName('random')
        .setDescription('Pick random members with a role')
        .addRoleOption((option) => option.setName('role').setDescription('Who to pick from. @everyone picks from the whole server').setRequired(true))
        .addIntegerOption((option) =>
          option.setName('count').setDescription(`How many to pick, at most ${MAX_PICKED}. One if left out`).setMinValue(1).setMaxValue(MAX_PICKED),
        )
        .addRoleOption((option) => option.setName('give').setDescription('A role to give to those who are picked')),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('give')
        .setDescription('Give a role to many members at once')
        .addRoleOption((option) => option.setName('role').setDescription('The role to give').setRequired(true))
        .addStringOption((option) =>
          option
            .setName('members')
            .setDescription('Who gets it')
            .setRequired(true)
            .addChoices(
              { name: 'Everyone', value: 'everyone' },
              { name: 'Humans', value: 'humans' },
              { name: 'Bots', value: 'bots' },
              { name: 'Members with a role', value: 'role' },
              { name: 'Members without roles', value: 'none' },
            ),
        )
        .addRoleOption(withOption),
    )
    .addSubcommand((cmd) =>
      cmd
        .setName('take')
        .setDescription('Take a role from many members at once')
        .addRoleOption((option) => option.setName('role').setDescription('The role to take away').setRequired(true))
        .addStringOption((option) =>
          option
            .setName('members')
            .setDescription('Who loses it')
            .setRequired(true)
            .addChoices(
              { name: 'Everyone', value: 'everyone' },
              { name: 'Humans', value: 'humans' },
              { name: 'Bots', value: 'bots' },
              { name: 'Members with a role', value: 'role' },
            ),
        )
        .addRoleOption(withOption),
    ),

  async execute(interaction) {
    if (!interaction.inCachedGuild()) return;
    const subcommand = interaction.options.getSubcommand();
    return subcommand === 'random' ? handleRandom(interaction) : handleChange(interaction, subcommand as RoleAction);
  },
});

/** Pick the members and show them to everyone, like a draw, after giving them the role if one was picked. */
async function handleRandom(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  const { guild } = interaction;
  const from = interaction.options.getRole('role', true);
  const count = interaction.options.getInteger('count') ?? 1;
  const give = interaction.options.getRole('give');

  // Only whoever used it sees what's wrong, so that's checked before the public answer
  const refusal = give && changeRefusal(guild, { action: 'give', roleId: give.id }, interaction.member, t);
  if (refusal) return sendError(interaction, refusal);

  await interaction.deferReply();
  if (!(await loadAllMembers(guild))) return replaceWithError(interaction, t('roleTools.notLoaded'));
  const { picked, candidates } = pickMembers(guild, from.id, count);
  if (picked.length === 0) return replaceWithError(interaction, t('roleTools.random.nobody', { role: roleMention(from.id) }));

  // Everyone sees it, so it's in the server's language
  const gt = guildTranslate(guild);
  const failed: string[] = [];
  if (give) {
    const reason = gt('roleTools.auditReason', { user: interaction.user.username });
    for (const userId of picked) {
      const member = guild.members.cache.get(userId);
      if (member?.roles.cache.has(give.id)) continue;
      await member?.roles.add(give.id, reason).catch((error: unknown) => {
        logger.warn(error, `Failed to give the role ${give.id} to ${userId} in guild ${guild.id}`);
        failed.push(userId);
      });
    }
  }

  const lines = [
    gt('roleTools.random.title', { count: picked.length }),
    from.id === guild.id
      ? gt('roleTools.random.fromEveryone', { count: candidates })
      : gt('roleTools.random.from', { role: roleMention(from.id), count: candidates }),
    give ? gt('roleTools.random.given', { role: roleMention(give.id) }) : null,
    '',
    ...picked.map((userId) => `- ${userMention(userId)}`),
    failed.length > 0 ? `\n${gt('roleTools.random.failed', { members: failed.map((userId) => userMention(userId)).join(', ') })}` : null,
  ];
  return interaction.editReply({
    ...createResponse(lines.filter((line) => line !== null).join('\n'), failed.length > 0 ? 'warning' : 'info'),
    allowedMentions: { parse: [] },
  });
}

/** Ask before a role is given to or taken from many members, with how many it's about. */
async function handleChange(interaction: ChatInputCommandInteraction<'cached'>, action: RoleAction): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  const { guild } = interaction;
  const change: RoleChange = {
    action,
    roleId: interaction.options.getRole('role', true).id,
    target: interaction.options.getString('members', true) as RoleTarget,
    withRoleId: interaction.options.getRole('with')?.id ?? null,
  };
  if (change.target === 'role' && !change.withRoleId) return sendError(interaction, t('roleTools.noWith'));
  const refusal = changeRefusal(guild, change, interaction.member, t);
  if (refusal) return sendError(interaction, refusal);

  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  // Shown with its buttons, so one whose message was dismissed can still be cancelled
  const running = getRunningJob(guild.id);
  if (running) return interaction.editReply(renderJob(running, t, true));
  if (!(await loadAllMembers(guild))) return sendError(interaction, t('roleTools.notLoaded'));

  const { length: count } = findMembers(guild, change);
  if (count === 0) return interaction.editReply(createResponse(t(`roleTools.${action}.nobody`), 'info'));
  return interaction.editReply({
    ...buildQuestion(
      {
        question: [
          t(`roleTools.${action}.question`, { role: roleMention(change.roleId), count }),
          t('roleTools.who', { who: describeTarget(change, t) }),
          t(`roleTools.${action}.leftOut`),
        ].join('\n'),
        confirm: t(`roleTools.${action}.confirm`),
        cancel: t('roleTools.cancel'),
      },
      { confirm: startId(change), cancel: BACK_OUT_ID },
    ),
    allowedMentions: { parse: [] },
  });
}
