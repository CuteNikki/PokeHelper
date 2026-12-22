import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  escapeMarkdown,
  type Guild,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  subtext,
  TextDisplayBuilder,
  time,
  TimestampStyles,
  userMention,
} from 'discord.js';

import { getOrCreateGuildLevelingConfiguration, getTopUsersByXP } from 'database/leveling';
import { getRound, getRounds, type RoundSettings, updateRound } from 'database/levelingRounds';

import type { LevelingRound, RoundUnit } from 'generated/prisma/client';
import { formatNumber } from 'utility/duration';
import { buttonIcon } from 'utility/emojis';
import type { Translate } from 'utility/i18next';
import { asRoundName, currentRound, isRoundLength, MAX_ROUND_LENGTH, MAX_ROUND_NAME, MAX_ROUNDS, ROUND_UNITS, roundName } from 'utility/leveling/rounds';
import { quietMessageOf, type ResponsePayload } from 'utility/response';
import { createSettingsPanel, SettingsRefusal, type SettingsPanel } from 'utility/settings';
import { roundPageUrl } from 'utility/site';
import { ThemeColors } from 'utility/theme';

/** Each round has its own panel, with its ID after this. */
export const ROUND_PANEL_PREFIX = 'round-';

/** Custom IDs of the buttons, the select and the popup around the rounds, followed by the round's ID where they act on one. */
export const ROUND_CONFIG_ID = {
  list: 'roundcfg:list',
  open: 'roundcfg-open',
  /** Opens the popup for a new round, which is sent with the other. */
  create: 'roundcfg:create',
  new: 'roundcfg:new',
  delete: 'roundcfg:delete:',
  confirmDelete: 'roundcfg:confirm-delete:',
  back: 'roundcfg:back:',
} as const;

export const unitLabel = (unit: RoundUnit, t: Translate) => t(`leveling.rounds.units.${unit}`);

/** How long a round is, typed as a whole number, or null if it isn't one. */
export const parseRoundLength = (text: string) => (/^\d{1,3}$/.test(text.trim()) ? Number(text.trim()) : null);

/** Why a round can't be that long, in words. */
export const tooLongText = (unit: RoundUnit, t: Translate) =>
  t('leveling.rounds.settings.every.tooLong', { max: formatNumber(MAX_ROUND_LENGTH[unit], t), unit: unitLabel(unit, t) });

/** Save a change, refused when the round would be longer than it can. */
async function change(roundId: string, changes: Partial<RoundSettings>) {
  const round = await getRound(roundId);
  if (!round) return;
  const after = { ...round, ...changes };
  if (!isRoundLength(after)) throw new SettingsRefusal((t) => tooLongText(after.unit, t));
  await updateRound(roundId, changes);
}

/** When the round going on is over. */
const endsText = (round: LevelingRound, t: Translate) =>
  t('leveling.rounds.ends', { time: time(currentRound(round, new Date()).to, TimestampStyles.RelativeTime) });

/** A round in the list: its name, and while leveling is on, when it's over and who's ahead. */
async function describeRound(round: LevelingRound, enabled: boolean, t: Translate) {
  const name = `**${escapeMarkdown(roundName(round, t))}**`;
  if (!enabled) return name;
  const [first] = await getTopUsersByXP(round.guildId, currentRound(round, new Date()), 1);
  const leader = first?.xp ? t('leveling.rounds.leader', { user: userMention(first.userId), xp: formatNumber(first.xp, t) }) : t('leveling.rounds.noLeader');
  return [name, endsText(round, t), leader].join('\n');
}

/** The settings of a round: its name, how long it is, and what its winner gets. */
export function getRoundSettings(roundId: string): SettingsPanel {
  return createSettingsPanel<LevelingRound>({
    id: `${ROUND_PANEL_PREFIX}${roundId}`,
    history: { area: 'leveling-rounds', item: (round) => round.name },
    title: (t) => t('leveling.rounds.settings.title'),
    permissions: ['ManageGuild'],
    // The custom IDs carry the round's ID, so make sure it's one of this server
    load: async (guildId) => {
      const round = await getRound(roundId);
      return round?.guildId === guildId ? round : null;
    },
    notConfigured: (t) => t('leveling.rounds.gone'),
    header: (round, { guild }, t) =>
      [
        t('leveling.rounds.settings.header', { round: escapeMarkdown(roundName(round, t)) }),
        endsText(round, t),
        ...(guild ? [subtext(t('leveling.rounds.settings.message', { url: roundPageUrl(guild.id, round.id) }))] : []),
      ].join('\n'),
    footer: (round, t) => [
      new ButtonBuilder()
        .setCustomId(`${ROUND_CONFIG_ID.delete}${round.id}`)
        .setLabel(t('leveling.rounds.settings.delete'))
        .setEmoji(buttonIcon('trash-2'))
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(ROUND_CONFIG_ID.list)
        .setLabel(t('leveling.rounds.settings.back'))
        .setEmoji(buttonIcon('chevron-left'))
        .setStyle(ButtonStyle.Secondary),
    ],
    tips: (t) => t('leveling.rounds.settings.tips', { returnObjects: true }),
    settings: [
      {
        type: 'text',
        key: 'name',
        maxLength: MAX_ROUND_NAME,
        label: (t) => t('leveling.rounds.settings.name.label'),
        description: (t) => t('leveling.rounds.settings.name.description'),
        defaultText: (t, round) => roundName({ ...round, name: null }, t),
        get: (round) => round.name,
        set: async (_guildId, text) => change(roundId, { name: asRoundName(text ?? '') }),
      },
      {
        type: 'text',
        key: 'every',
        maxLength: 3,
        required: true,
        label: (t) => t('leveling.rounds.settings.every.label'),
        description: (t) => t('leveling.rounds.settings.every.description'),
        validate: (text, t) => ((parseRoundLength(text) ?? 0) < 1 ? t('leveling.rounds.settings.every.invalid') : null),
        get: (round) => String(round.every),
        set: async (_guildId, text) => {
          const every = parseRoundLength(text ?? '');
          if (every) await change(roundId, { every });
        },
      },
      {
        type: 'choice',
        key: 'unit',
        label: (t) => t('leveling.rounds.settings.unit.label'),
        description: (t) => t('leveling.rounds.settings.unit.description'),
        options: ROUND_UNITS.map((unit) => ({ value: unit, label: (t: Translate) => unitLabel(unit, t) })),
        get: (round) => round.unit,
        set: async (_guildId, unit) => change(roundId, { unit: unit as RoundUnit }),
      },
      {
        type: 'role',
        key: 'role',
        assignable: true,
        label: (t) => t('leveling.rounds.settings.role.label'),
        description: (t) => t('leveling.rounds.settings.role.description'),
        get: (round) => round.roleId,
        set: async (_guildId, roleId) => change(roundId, { roleId }),
      },
      {
        type: 'boolean',
        key: 'announce',
        defaultValue: true,
        label: (t) => t('leveling.rounds.settings.announce.label'),
        description: (t) => t('leveling.rounds.settings.announce.description'),
        get: (round) => round.announce,
        set: async (_guildId, announce) => change(roundId, { announce }),
      },
    ],
  });
}

/** A server's rounds, how each is going, a select to open one, and a button to add another. */
export async function renderRoundList(guild: Guild, t: Translate): Promise<ResponsePayload> {
  const { enabled } = await getOrCreateGuildLevelingConfiguration(guild.id);
  const rounds = await getRounds(guild.id);
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          t('leveling.rounds.list.title'),
          t('leveling.rounds.list.description'),
          subtext(t('leveling.rounds.list.count', { count: formatNumber(rounds.length, t), max: formatNumber(MAX_ROUNDS, t) })),
        ].join('\n'),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));

  if (!enabled) {
    container
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(t('leveling.disabled')))
      .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));
  }
  const lines = await Promise.all(rounds.map((round) => describeRound(round, enabled, t)));
  if (lines.length === 0) lines.push(t('leveling.rounds.list.none'));
  lines.forEach((line, index) => {
    if (index > 0) container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(line));
  });
  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large));
  if (rounds.length > 0) {
    container.addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(ROUND_CONFIG_ID.open)
          .setPlaceholder(t('leveling.rounds.list.placeholder'))
          .addOptions(rounds.map((round) => new StringSelectMenuOptionBuilder().setLabel(roundName(round, t)).setValue(round.id))),
      ),
    );
  }
  container.addActionRowComponents(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(ROUND_CONFIG_ID.create)
        .setLabel(t('leveling.rounds.list.create'))
        .setEmoji(buttonIcon('plus'))
        .setStyle(ButtonStyle.Success)
        .setDisabled(rounds.length >= MAX_ROUNDS),
    ),
  );
  return quietMessageOf(container);
}
