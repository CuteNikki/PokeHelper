import type { CardsAnswer } from 'api/types';

import { CARD_OPTIONS, type CardKind, cardLine, type CardOptions } from 'utility/cards/card';
import { cardPresets } from 'utility/cards/presets';
import { cardStarts, cardWords } from 'utility/cards/words';
import type { Translate } from 'utility/i18next';

/** What a custom message's cards can have, which is everything but what's about a member, as it has none. */
const SERVER_OPTIONS: CardOptions = {
  ...CARD_OPTIONS,
  images: CARD_OPTIONS.images.filter((image) => image !== 'userBanner' && image !== 'userAvatar'),
  avatarImages: CARD_OPTIONS.avatarImages.filter((image) => image !== 'user'),
  cornerImages: CARD_OPTIONS.cornerImages.filter((image) => image !== 'userAvatar'),
  progressSources: CARD_OPTIONS.progressSources.filter((source) => source !== 'level'),
};

/** What the designer offers on a page, for its kinds of messages. A card's words are the server's, as it's posted there. */
export function cardsAnswer<Kind extends CardKind>(kinds: readonly Kind[], t: Translate): CardsAnswer<Kind> {
  const isAboutServer = kinds.every((kind) => kind === 'custom');
  return {
    presets: Object.fromEntries(kinds.map((kind) => [kind, cardPresets(cardWords(kind, t))])) as CardsAnswer<Kind>['presets'],
    options: isAboutServer ? SERVER_OPTIONS : CARD_OPTIONS,
    starts: Object.fromEntries(kinds.map((kind) => [kind, cardStarts(kind, t)])) as CardsAnswer<Kind>['starts'],
    newLine: cardLine({ text: isAboutServer ? '{server.name}' : '{user.name}', color: '#ffffff' }),
  };
}
