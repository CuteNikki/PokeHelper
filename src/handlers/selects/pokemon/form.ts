import type { StringSelectMenuInteraction } from 'discord.js';

import { SelectMenu } from 'classes/base/select';

import { getTranslate } from 'utility/i18next';
import { parsePokedexFormSelectId, POKEDEX_FORM_SELECT_ID } from 'utility/pokedex/entry';
import { openPokedexEntry } from 'utility/pokedex/pageRender';
import { sendError } from 'utility/response';

/** The forms select of a Pokédex entry, like Alolan Raichu or Mega Charizard X. */
export default new SelectMenu({
  customId: POKEDEX_FORM_SELECT_ID,
  includesCustomId: true,
  async execute(interaction) {
    const view = parsePokedexFormSelectId(interaction.customId);
    const slug = interaction.isStringSelectMenu() ? interaction.values[0] : undefined;
    if (!view || !slug) return sendError(interaction, getTranslate(interaction.locale)('system.outdated'));
    // Only string selects have this custom ID
    return openPokedexEntry(interaction as StringSelectMenuInteraction, slug, view, 'start');
  },
});
