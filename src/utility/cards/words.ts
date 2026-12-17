import type { CardWords } from 'utility/cards/presets';
import type { Translate } from 'utility/i18next';

/** The messages that can have cards. A custom message has no member, so its cards are about the server. */
export const CARD_KINDS = ['welcome', 'leave', 'levelUp', 'weekly', 'monthly', 'birthday', 'custom'] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** The words a kind of message's cards start with, in the server's language, and the parts it has on. */
export function cardWords(kind: CardKind, t: Translate): CardWords {
  const member = t('welcome.card.member');
  switch (kind) {
    case 'welcome':
    case 'leave':
      return { label: t(`welcome.card.${kind}`), member };
    case 'levelUp':
      return { label: t('welcome.card.levelUp'), member: t('welcome.card.level'), progress: t('welcome.card.levelProgress') };
    case 'weekly':
    case 'monthly':
      return { label: t(`welcome.card.${kind}`), member: t('welcome.card.level'), bigNumber: { value: '{winner.xp}', label: t('welcome.card.xp') } };
    case 'birthday':
      return { label: t('welcome.card.birthday'), member: '{age.text}', bigNumber: { value: '{age}', label: t('welcome.card.years') } };
    case 'custom': {
      const members = t('welcome.card.members');
      return { label: t('welcome.card.custom'), member: members, server: { name: '{server.name}', handle: members } };
    }
  }
}
