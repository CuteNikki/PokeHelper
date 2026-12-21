import { type Card, CARD_SIZES, completeCard } from 'utility/cards/card';
import type { ResolvedCard } from 'utility/cards/render';
import type { Translate } from 'utility/i18next';
import { levelProgress } from 'utility/leveling/xp';
import { fillPlaceholders, type PlaceholderValues } from 'utility/welcome/placeholders';

const HTTP_LINK = /^https?:\/\/\S+$/i;
/** How blurred the avatar is that stands in for a missing background picture, at least. */
const FALLBACK_BLUR = 28;
/** What a number can have in it once filled in, like the thousands separators of {memberCount}, which are left out to read it. */
const NOT_A_DIGIT = /[^\d.-]/g;

/** Whether drawing the card needs the member's banner, which Discord only says when the bot asks for the whole user. */
export const needsBanner = (card: Card) => card.background.type === 'image' && card.background.image === 'userBanner';

/** A number as the language writes it, like 1.234,5 in German, written the plain way, like 1234.5. */
function asPlainNumber(text: string, t: Translate) {
  const parts = new Intl.NumberFormat(t('locale')).formatToParts(1234.5);
  const group = parts.find((part) => part.type === 'group')?.value ?? ',';
  const decimal = parts.find((part) => part.type === 'decimal')?.value ?? '.';
  return text.replaceAll(group, '').replaceAll(decimal, '.');
}

/**
 * A card with what it shows for a member: its texts with their placeholders filled in as plain text, and the pictures it draws.
 * @param banner The member's banner, for a card that has it as its background.
 */
export function resolveCard(saved: Card, values: PlaceholderValues, t: Translate, banner: string | null): ResolvedCard {
  const card = completeCard(saved);
  const fill = (text: string) => fillPlaceholders(text, values, t, 'plain').text.trim();
  const link = (template: string) => {
    const url = fillPlaceholders(template, values, t, 'link').text.trim();
    return HTTP_LINK.test(url) ? url : null;
  };
  const number = (template: string) => {
    const value = Number.parseFloat(asPlainNumber(fill(template), t).replace(NOT_A_DIGIT, ''));
    return Number.isFinite(value) ? value : null;
  };

  const avatars: Record<Card['avatar']['image'], () => string | null> = {
    user: () => values.user.avatar,
    serverIcon: () => values.server.icon,
    url: () => link(card.avatar.url),
  };
  const avatarUrl = avatars[card.avatar.image]();

  const { background } = card;
  const pictures: Record<Card['background']['image'], () => string | null> = {
    userBanner: () => banner,
    userAvatar: () => values.user.avatar,
    serverBanner: () => values.server.banner,
    serverIcon: () => values.server.icon,
    url: () => link(background.url),
  };
  let imageUrl = background.type === 'image' ? pictures[background.image]() : null;
  let { blur } = background;
  // Without one, like for a member who has no banner, a blurred copy of the avatar looks meant and their own, unlike a plain gradient
  if (background.type === 'image' && !imageUrl && background.fallback === 'avatar') {
    imageUrl = avatarUrl ?? values.user.avatar;
    blur = Math.max(blur, FALLBACK_BLUR);
  }

  const corners: Record<Card['corner']['image'], () => string | null> = {
    serverIcon: () => values.server.icon,
    userAvatar: () => values.user.avatar,
    url: () => link(card.corner.url),
  };

  const { progress } = card;
  // The way to the next level goes by the XP of a level up or a win, or else the member's own
  const xp = values.levelUp?.totalXp ?? values.winner?.totalXp ?? values.user.xp ?? 0;
  const [value, max] = [number(progress.value), number(progress.max)];
  const fraction = progress.source === 'level' ? levelProgress(xp) : value !== null && max ? Math.min(1, Math.max(0, value / max)) : 0;

  // The sizes are for the wide card, and a bigger one has everything bigger, or it would look empty
  const { width, height } = CARD_SIZES[card.size];
  const scale = Math.sqrt((width * height) / (CARD_SIZES.wide.width * CARD_SIZES.wide.height));
  const by = (value: number) => Math.round(value * scale);

  // A square card is too narrow for the avatar beside the text, so it's always above or below it
  const layouts: Partial<Record<Card['layout'], Card['layout']>> = { row: 'stack', 'row-reverse': 'stack-reverse' };
  const layout = card.size === 'square' ? (layouts[card.layout] ?? card.layout) : card.layout;

  return {
    width,
    height,
    layout,
    background: { type: background.type, color: background.color, color2: background.color2, angle: background.angle, imageUrl, blur, dim: background.dim },
    decor: card.decor,
    panel: { ...card.panel, radius: by(card.panel.radius) },
    avatar: { ...card.avatar, size: by(card.avatar.size), url: avatarUrl },
    spacing: { inset: by(card.spacing.inset), padding: by(card.spacing.padding), avatarGap: by(card.spacing.avatarGap), lineGap: by(card.spacing.lineGap) },
    lines: card.lines.map((line) => ({ ...line, size: by(line.size), text: fill(line.text) })).filter((line) => line.text.length > 0),
    progress: { ...progress, height: by(progress.height), labelSize: by(progress.labelSize), label: fill(progress.label), fraction },
    chips: { ...card.chips, size: by(card.chips.size), items: card.chips.items.map(fill).filter((item) => item.length > 0) },
    bigNumber: {
      ...card.bigNumber,
      size: by(card.bigNumber.size),
      labelSize: by(card.bigNumber.labelSize),
      value: fill(card.bigNumber.value),
      label: fill(card.bigNumber.label),
    },
    corner: { ...card.corner, size: by(card.corner.size), url: corners[card.corner.image]() },
  };
}
