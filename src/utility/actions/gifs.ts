import { SECOND } from 'utility/duration';
import { logger } from 'utility/logger';

/** nekos.best, which has a category of anime GIFs for every action, with the anime each is from. */
const API_URL = 'https://nekos.best/api/v2';
/** GIFs asked for at once, the most nekos.best gives, so most uses take one already there instead of waiting for it. */
const BATCH_SIZE = 20;
const TIMEOUT = 5 * SECOND;

/** A GIF and the anime it's from, which the message credits. */
export interface ActionGif {
  url: string;
  anime: string;
}

interface ApiAnswer {
  results?: { url?: unknown; anime_name?: unknown }[];
}

/** The GIFs fetched but not used yet, by category. */
const pools = new Map<string, ActionGif[]>();
/** The requests on the way, so everyone waiting for the same category waits for one. */
const pending = new Map<string, Promise<void>>();

async function fetchBatch(category: string): Promise<ActionGif[]> {
  const response = await fetch(`${API_URL}/${category}?amount=${BATCH_SIZE}`, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw new Error(`nekos.best answered ${response.status} for ${category}`);
  const answer = (await response.json()) as ApiAnswer;
  return (answer.results ?? []).flatMap((result) =>
    typeof result.url === 'string' && typeof result.anime_name === 'string' ? [{ url: result.url, anime: result.anime_name }] : [],
  );
}

function refill(category: string): Promise<void> {
  let request = pending.get(category);
  if (!request) {
    request = fetchBatch(category)
      .then((gifs) => void pools.set(category, gifs))
      .finally(() => pending.delete(category));
    pending.set(category, request);
  }
  return request;
}

/** Whether a GIF of a category is there already, so getting one doesn't wait for nekos.best. */
export const hasActionGif = (category: string) => (pools.get(category)?.length ?? 0) > 0;

/** A GIF of a category no one got yet, or null when nekos.best can't be reached, so the action is sent without one. Never throws. */
export async function getActionGif(category: string): Promise<ActionGif | null> {
  if (!pools.get(category)?.length) {
    try {
      await refill(category);
    } catch (error) {
      logger.warn(error, `nekos.best couldn't be reached for ${category}`);
      return null;
    }
  }
  return pools.get(category)?.shift() ?? null;
}
