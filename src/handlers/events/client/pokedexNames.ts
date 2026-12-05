import { Events } from 'discord.js';

import { Event } from 'classes/base/event';

import { logger } from 'utility/logger';
import { loadPokedexData } from 'utility/pokedex/names';

/**
 * Loads the Pokémon names right away, so the first lookup after a restart has the real ones. Otherwise it would load them itself and
 * could get the ones made from slugs, like "Pikachu Cosplay", as those often come a moment before the real ones.
 */
export default new Event({
  name: Events.ClientReady,
  once: true,
  async execute() {
    await loadPokedexData().catch((error: unknown) => logger.warn(error, 'Failed to load the Pokémon names, they load with the first lookup instead'));
  },
});
