import type { User } from 'discord.js';

import { needsBanner, resolveCard } from 'utility/cards/resolve';
import type { CardProblem } from 'utility/cards/card';
import { renderCard } from 'utility/cards/render';
import { MINUTE } from 'utility/duration';
import type { Translate } from 'utility/i18next';
import type { LoadedFile } from 'utility/messages/build';
import { blocksOf, mapBlocks } from 'utility/messages/parts';
import type { Block, Content, Picture, SlotBlock } from 'utility/messages/types';
import type { PlaceholderValues } from 'utility/welcome/placeholders';

/** How big the banner is asked for: at least as wide as a card, in one of the sizes Discord has (powers of two). */
const BANNER_SIZE = 1024;

/** How long a member's banner is kept, so a card designed with it doesn't ask Discord for it again every time. */
const BANNER_KEPT = { time: 5 * MINUTE, count: 100 };
const banners = new Map<string, { url: Promise<string | null>; at: number }>();

/** A member's profile banner for a card's background, or null without one. Discord.js doesn't cache it, so the user is fetched for it. */
export function cardBannerOf(user: User): Promise<string | null> {
  const now = Date.now();
  const kept = banners.get(user.id);
  if (kept && now - kept.at < BANNER_KEPT.time) return kept.url;
  const url = user
    .fetch(true)
    .catch(() => user)
    .then((fetched) => fetched.bannerURL({ size: BANNER_SIZE }) ?? null);
  banners.delete(user.id);
  banners.set(user.id, { url, at: now });
  if (banners.size > BANNER_KEPT.count) banners.delete(banners.keys().next().value!);
  return url;
}

/** The pictures of a block, beside its text or in a gallery. */
const picturesOf = (block: Block | SlotBlock): Picture[] =>
  block.type === 'pictures' ? block.pictures : block.type === 'text' && block.accessory?.type === 'picture' ? [block.accessory.picture] : [];

/** Whether content has a card, which takes drawing before it's posted. */
export const hasCards = (content: Content<Block | SlotBlock>) =>
  blocksOf(content).some((block) => picturesOf(block).some((picture) => 'card' in picture.source));

/** The name a card is attached as. */
const fileOf = (picture: Picture) => ({ id: `card-${picture.id}`, name: 'card.png' });

/**
 * Draw the cards of content for a member, which then are uploads of the message, as the bot builds it with the files it's given.
 * @param user Who it's for, whose banner is asked for when a card has it.
 * @param problems Gets the pictures that couldn't be loaded, like a background link that's gone, which are left out.
 */
export async function drawCards<B extends Block | SlotBlock>(
  content: Content<B>,
  values: PlaceholderValues,
  t: Translate,
  user: User | null,
  problems: CardProblem[] = [],
): Promise<{ content: Content<B>; files: Map<string, LoadedFile> }> {
  const files = new Map<string, LoadedFile>();
  if (!hasCards(content)) return { content, files };
  let banner: string | null | undefined;
  const bannerOf = async () => {
    banner ??= user ? await cardBannerOf(user) : null;
    return banner;
  };

  const drawn = new Map<string, Picture>();
  const draw = async (picture: Picture) => {
    if (!('card' in picture.source)) return;
    const { card } = picture.source;
    const data = await renderCard(resolveCard(card, values, t, needsBanner(card) ? await bannerOf() : null), problems);
    const file = fileOf(picture);
    files.set(file.id, { ...file, data });
    drawn.set(picture.id, { ...picture, source: { upload: file.id } });
  };
  await Promise.all(blocksOf(content).flatMap(picturesOf).map(draw));

  const swapped = (picture: Picture) => drawn.get(picture.id) ?? picture;
  return {
    content: mapBlocks(content, (block): B[] => {
      if (block.type === 'pictures') return [{ ...block, pictures: block.pictures.map(swapped) }];
      if (block.type === 'text' && block.accessory?.type === 'picture')
        return [{ ...block, accessory: { ...block.accessory, picture: swapped(block.accessory.picture) } }];
      return [block];
    }),
    files,
  };
}
