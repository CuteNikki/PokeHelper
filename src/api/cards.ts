import { ApiError } from 'api/error';

import {
  BORDER_STYLES,
  type Card,
  CARD_AVATAR_IMAGES,
  CARD_BACKGROUNDS,
  CARD_CORNER_IMAGES,
  CARD_CORNERS,
  CARD_DECORS,
  CARD_FALLBACKS,
  CARD_FONT_IDS,
  CARD_IMAGES,
  CARD_LAYOUTS,
  CARD_PROGRESS_SOURCES,
  CARD_RANGES,
  CARD_SIZE_IDS,
  type CardFontId,
  type CardLine,
  type CardShadow,
  cardFont,
  completeCard,
  MAX_CARD_CHIPS,
  MAX_CARD_LINE_LENGTH,
  MAX_CARD_LINES,
} from 'utility/cards/card';
import { MAX_LINK_LENGTH } from 'utility/messages/content';
import { isImageInput } from 'utility/welcome/placeholders';

import { asBoolean, asFields, asListOf, asOneOf, asText } from 'api/content';

/** Reads a card the dashboard sent, refusing anything the designer can't make. */

const invalid = () => new ApiError('invalid');

type Range = keyof typeof CARD_RANGES;

const asNumber = (range: Range) => (value: unknown) => {
  const [min, max] = CARD_RANGES[range];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw invalid();
  return value;
};

const asHex = (value: unknown) => {
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/.test(value)) throw invalid();
  return value;
};

const asShadow = (value: unknown): CardShadow => {
  const shadow = asFields(value);
  return {
    color: asHex(shadow.color),
    opacity: asNumber('shadowOpacity')(shadow.opacity),
    blur: asNumber('shadowBlur')(shadow.blur),
    x: asNumber('shadowOffset')(shadow.x),
    y: asNumber('shadowOffset')(shadow.y),
  };
};

/** A font with one of the weights it has. */
const asFontWeight = (fields: Record<string, unknown>): { font: CardFontId; weight: number } => {
  const font = asOneOf(CARD_FONT_IDS)(fields.font);
  const weight = fields.weight;
  if (typeof weight !== 'number' || !(cardFont(font).weights as readonly number[]).includes(weight)) throw invalid();
  return { font, weight };
};

/** A text with placeholders on a card. Made when it's used, as api/content imports this file before it's done. */
const asCardText = (value: unknown) => asText(MAX_CARD_LINE_LENGTH)(value);

/** A link to a picture, needed only when it's what's shown, which can be a placeholder that's a picture, like {user.avatar}. */
const asPictureLink = (value: unknown, isShown: boolean) => {
  const url = asText(MAX_LINK_LENGTH)(value).trim();
  if (isShown && !isImageInput(url)) throw new ApiError('link');
  return url;
};

const asLine = (value: unknown): CardLine => {
  const line = asFields(value);
  const { font, weight } = asFontWeight(line);
  return {
    text: asText(MAX_CARD_LINE_LENGTH)(line.text),
    size: asNumber('lineSize')(line.size),
    font,
    weight,
    italic: asBoolean(line.italic),
    uppercase: asBoolean(line.uppercase),
    lineHeight: asNumber('lineHeight')(line.lineHeight),
    spacing: asNumber('letterSpacing')(line.spacing),
    outlineWidth: asNumber('outlineWidth')(line.outlineWidth),
    outlineColor: asHex(line.outlineColor),
    color: asHex(line.color),
    opacity: asNumber('lineOpacity')(line.opacity),
    badge: asBoolean(line.badge),
    badgeColor: asHex(line.badgeColor),
    badgeOpacity: asNumber('lineOpacity')(line.badgeOpacity),
    badgeRadius: asNumber('badgeRadius')(line.badgeRadius),
    badgePaddingX: asNumber('badgePaddingX')(line.badgePaddingX),
    badgePaddingY: asNumber('badgePaddingY')(line.badgePaddingY),
    shadow: asBoolean(line.shadow),
    shadowStyle: asShadow(line.shadowStyle),
  };
};

export const asCard = (value: unknown): Card => {
  const sent = asFields(value);
  // One from a dashboard that was open before a part existed gets it as new cards have it
  const card = completeCard({ ...sent, avatar: asFields(sent.avatar) } as unknown as Card) as unknown as Record<string, unknown>;
  const background = asFields(card.background);
  const decor = asFields(card.decor);
  const panel = asFields(card.panel);
  const avatar = asFields(card.avatar);
  const spacing = asFields(card.spacing);
  const progress = asFields(card.progress);
  const chips = asFields(card.chips);
  const bigNumber = asFields(card.bigNumber);
  const corner = asFields(card.corner);
  const image = asOneOf(CARD_IMAGES)(background.image);
  const url = asPictureLink(background.url, image === 'url' && background.type === 'image');
  const avatarImage = asOneOf(CARD_AVATAR_IMAGES)(avatar.image);
  const avatarEnabled = asBoolean(avatar.enabled);
  const cornerImage = asOneOf(CARD_CORNER_IMAGES)(corner.image);
  const cornerEnabled = asBoolean(corner.enabled);
  return {
    layout: asOneOf(CARD_LAYOUTS)(card.layout),
    background: {
      type: asOneOf(CARD_BACKGROUNDS)(background.type),
      color: asHex(background.color),
      color2: asHex(background.color2),
      angle: asNumber('angle')(background.angle),
      image,
      url,
      blur: asNumber('backgroundBlur')(background.blur),
      dim: asNumber('dim')(background.dim),
      fallback: asOneOf(CARD_FALLBACKS)(background.fallback),
    },
    decor: {
      type: asOneOf(CARD_DECORS)(decor.type),
      color: asHex(decor.color),
      opacity: asNumber('decorOpacity')(decor.opacity),
      size: asNumber('decorSize')(decor.size),
      spacing: asNumber('decorSpacing')(decor.spacing),
      angle: asNumber('decorAngle')(decor.angle),
      blur: asNumber('decorBlur')(decor.blur),
    },
    panel: {
      enabled: asBoolean(panel.enabled),
      color: asHex(panel.color),
      opacity: asNumber('opacity')(panel.opacity),
      radius: asNumber('panelRadius')(panel.radius),
      blur: asNumber('panelBlur')(panel.blur),
      border: asBoolean(panel.border),
      borderColor: asHex(panel.borderColor),
      borderOpacity: asNumber('opacity')(panel.borderOpacity),
      borderWidth: asNumber('borderWidth')(panel.borderWidth),
      borderStyle: asOneOf(BORDER_STYLES)(panel.borderStyle),
      shadow: asBoolean(panel.shadow),
      shadowStyle: asShadow(panel.shadowStyle),
    },
    avatar: {
      enabled: avatarEnabled,
      image: avatarImage,
      url: asPictureLink(avatar.url, avatarEnabled && avatarImage === 'url'),
      radius: asNumber('avatarRadius')(avatar.radius),
      size: asNumber('avatarSize')(avatar.size),
      ring: asBoolean(avatar.ring),
      ringColor: asHex(avatar.ringColor),
      shadow: asBoolean(avatar.shadow),
      shadowStyle: asShadow(avatar.shadowStyle),
    },
    spacing: {
      inset: asNumber('inset')(spacing.inset),
      padding: asNumber('padding')(spacing.padding),
      avatarGap: asNumber('avatarGap')(spacing.avatarGap),
      lineGap: asNumber('lineGap')(spacing.lineGap),
    },
    lines: asListOf(asLine, MAX_CARD_LINES)(card.lines),
    size: asOneOf(CARD_SIZE_IDS)(card.size),
    progress: {
      enabled: asBoolean(progress.enabled),
      source: asOneOf(CARD_PROGRESS_SOURCES)(progress.source),
      value: asCardText(progress.value),
      max: asCardText(progress.max),
      label: asCardText(progress.label),
      height: asNumber('progressHeight')(progress.height),
      radius: asNumber('badgeRadius')(progress.radius),
      color: asHex(progress.color),
      color2: asHex(progress.color2),
      trackColor: asHex(progress.trackColor),
      trackOpacity: asNumber('opacity')(progress.trackOpacity),
      ...asFontWeight(progress),
      labelSize: asNumber('textSize')(progress.labelSize),
      labelColor: asHex(progress.labelColor),
    },
    chips: {
      enabled: asBoolean(chips.enabled),
      items: asListOf(asCardText, MAX_CARD_CHIPS)(chips.items),
      size: asNumber('textSize')(chips.size),
      ...asFontWeight(chips),
      color: asHex(chips.color),
      fill: asHex(chips.fill),
      fillOpacity: asNumber('opacity')(chips.fillOpacity),
      radius: asNumber('badgeRadius')(chips.radius),
    },
    bigNumber: {
      enabled: asBoolean(bigNumber.enabled),
      value: asCardText(bigNumber.value),
      label: asCardText(bigNumber.label),
      size: asNumber('bigNumberSize')(bigNumber.size),
      labelSize: asNumber('textSize')(bigNumber.labelSize),
      ...asFontWeight(bigNumber),
      color: asHex(bigNumber.color),
      labelColor: asHex(bigNumber.labelColor),
    },
    corner: {
      enabled: cornerEnabled,
      image: cornerImage,
      url: asPictureLink(corner.url, cornerEnabled && cornerImage === 'url'),
      position: asOneOf(CARD_CORNERS)(corner.position),
      size: asNumber('cornerSize')(corner.size),
      radius: asNumber('avatarRadius')(corner.radius),
      opacity: asNumber('opacity')(corner.opacity),
    },
  };
};
