import { type Card, CARD_SIZE } from 'utility/cards/card';
import type { ResolvedCard } from 'utility/cards/render';
import type { Translate } from 'utility/i18next';
import { fillPlaceholders, type PlaceholderValues } from 'utility/welcome/placeholders';

const HTTP_LINK = /^https?:\/\/\S+$/i;
/** How blurred the avatar is that stands in for a missing background picture, at least. */
const FALLBACK_BLUR = 28;

/** Whether drawing the card needs the member's banner, which Discord only says when the bot asks for the whole user. */
export const needsBanner = (card: Card) => card.background.type === 'image' && card.background.image === 'userBanner';

/**
 * A card with what it shows for a member: its lines with their placeholders filled in as plain text, and the pictures it draws.
 * @param banner The member's banner, for a card that has it as its background.
 */
export function resolveCard(card: Card, values: PlaceholderValues, t: Translate, banner: string | null): ResolvedCard {
  const { background } = card;
  const link = () => {
    const url = fillPlaceholders(background.url, values, t, 'link').text.trim();
    return HTTP_LINK.test(url) ? url : null;
  };
  const pictures: Record<Card['background']['image'], () => string | null> = {
    userBanner: () => banner,
    userAvatar: () => values.user.avatar,
    serverBanner: () => values.server.banner,
    serverIcon: () => values.server.icon,
    url: link,
  };
  let imageUrl = background.type === 'image' ? pictures[background.image]() : null;
  let { blur } = background;
  // Without one, like for a member who has no banner, a blurred copy of their avatar looks meant and their own, unlike a plain gradient
  if (background.type === 'image' && !imageUrl && background.fallback === 'avatar') {
    imageUrl = values.user.avatar;
    blur = Math.max(blur, FALLBACK_BLUR);
  }

  return {
    ...CARD_SIZE,
    layout: card.layout,
    background: { type: background.type, color: background.color, color2: background.color2, angle: background.angle, imageUrl, blur, dim: background.dim },
    decor: card.decor,
    panel: card.panel,
    avatar: { ...card.avatar, url: values.user.avatar },
    spacing: card.spacing,
    lines: card.lines.map((line) => ({ ...line, text: fillPlaceholders(line.text, values, t, 'plain').text.trim() })).filter((line) => line.text.length > 0),
  };
}
