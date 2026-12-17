import { ApiError } from 'api/error';

import {
  BORDER_STYLES,
  type Card,
  CARD_BACKGROUNDS,
  CARD_DECORS,
  CARD_FALLBACKS,
  CARD_FONT_IDS,
  CARD_IMAGES,
  CARD_LAYOUTS,
  CARD_RANGES,
  type CardLine,
  type CardShadow,
  cardFont,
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

const asLine = (value: unknown): CardLine => {
  const line = asFields(value);
  const font = asOneOf(CARD_FONT_IDS)(line.font);
  const weight = line.weight;
  if (typeof weight !== 'number' || !(cardFont(font).weights as readonly number[]).includes(weight)) throw invalid();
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
  const card = asFields(value);
  const background = asFields(card.background);
  const decor = asFields(card.decor);
  const panel = asFields(card.panel);
  const avatar = asFields(card.avatar);
  const spacing = asFields(card.spacing);
  const image = asOneOf(CARD_IMAGES)(background.image);
  const url = asText(MAX_LINK_LENGTH)(background.url).trim();
  // Only a background from a link needs one, which can be a placeholder that's a picture, like {user.avatar}
  if (image === 'url' && background.type === 'image' && !isImageInput(url)) throw new ApiError('link');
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
      enabled: asBoolean(avatar.enabled),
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
  };
};
