import { Button } from 'classes/base/button';

import { getTranslate } from 'utility/i18next';
import { buildPokedexSearchModal, parsePokedexCustomId, POKEDEX_CUSTOM_ID_PREFIX } from 'utility/pokedex/entry';
import { openPokedexEntry } from 'utility/pokedex/pageRender';
import { sendError } from 'utility/response';

/**
 * The buttons of a Pokédex entry: previous, next, search, shiny and the evolutions. Each carries the entry it leads to, so they work
 * however old the message is. Like the entry's other buttons, anyone else pressing one gets the entry in an answer only they see.
 */
export default new Button({
  customId: POKEDEX_CUSTOM_ID_PREFIX,
  includesCustomId: true,
  async execute(interaction) {
    const parsed = parsePokedexCustomId(interaction.customId);
    if (!parsed) return sendError(interaction, getTranslate(interaction.locale)('system.outdated'));
    // The search button asks which Pokémon in a popup, which has to be the first answer
    if (parsed.action === 'search') return interaction.showModal(buildPokedexSearchModal(parsed.view, getTranslate(interaction.locale)));
    // Shiny and text show the same Pokémon another way, so Back stays
    return openPokedexEntry(interaction, parsed.slug, parsed.view, parsed.action === 'shiny' || parsed.action === 'mode' ? 'stay' : 'start');
  },
});
