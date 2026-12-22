import type { Guild } from 'discord.js';

import { getOrCreateGuildLevelingConfiguration } from 'database/leveling';
import { createRound, deleteRound, getRounds, type RoundWithLast } from 'database/levelingRounds';

import type { LevelingRound } from 'generated/prisma/client';
import { recordChange } from 'utility/history';
import { guildTranslate } from 'utility/i18next';
import { takeWinnerRole } from 'utility/leveling/reset';
import { type RoundLength, roundName } from 'utility/leveling/rounds';

const noteChange = (guild: Guild, action: 'created' | 'deleted', round: LevelingRound) =>
  recordChange({ guildId: guild.id, area: 'leveling-rounds', action, item: roundName(round, guildTranslate(guild)) });

/** Add a round to a server, or null when it has as many as it can. */
export async function addRoundHere(guild: Guild, settings: RoundLength & Pick<LevelingRound, 'name'>) {
  await getOrCreateGuildLevelingConfiguration(guild.id);
  const round = await createRound(guild.id, settings);
  if (round) noteChange(guild, 'created', round);
  return round;
}

/** Delete a round with who won it. Its last winner loses the role, as nobody else would take it from them anymore. */
export async function removeRoundHere(guild: Guild, round: RoundWithLast) {
  await takeWinnerRole(guild, round, await getRounds(guild.id));
  await deleteRound(round.id);
  noteChange(guild, 'deleted', round);
}
