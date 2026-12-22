import type { CardKind, CardStarts } from 'utility/cards/card';
import type { CardWords } from 'utility/cards/presets';
import type { Translate } from 'utility/i18next';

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
    case 'round':
      return { label: t(`welcome.card.${kind}`), member: t('welcome.card.level'), bigNumber: { value: '{winner.xp}', label: t('welcome.card.xp') } };
    case 'birthday':
      return { label: t('welcome.card.birthday'), member: '{age.text}', bigNumber: { value: '{age}', label: t('welcome.card.years') } };
    case 'custom': {
      const members = t('welcome.card.members');
      return { label: t('welcome.card.custom'), member: members, server: { name: '{server.name}', handle: members } };
    }
  }
}

/** The members a server is on its way to, until whoever designs the card picks a number of their own. */
const MEMBER_GOAL = 100;

/** What the parts that a kind of message's cards don't have on start with. */
export function cardStarts(kind: CardKind, t: Translate): CardStarts {
  const level = t('welcome.card.level');
  const words = cardWords(kind, t);
  const members: CardStarts = {
    progress: { source: 'numbers', value: '{memberCount}', max: String(MEMBER_GOAL), label: `{memberCount} / ${MEMBER_GOAL}` },
    bigNumber: { value: '{memberCount}', label: t('welcome.card.membersLabel') },
    chips: ['{server.name}', words.member],
  };
  const wayToNext = (label: string): CardStarts['progress'] => ({ source: 'level', value: '', max: '', label });
  switch (kind) {
    case 'welcome':
    case 'leave':
    case 'custom':
      return members;
    case 'levelUp':
      return {
        progress: wayToNext(t('welcome.card.levelProgress')),
        bigNumber: { value: '{level}', label: t('welcome.card.levelLabel') },
        chips: [level, '#{level.rank}'],
      };
    case 'weekly':
    case 'monthly':
    case 'round':
      return { progress: wayToNext(level), bigNumber: words.bigNumber!, chips: [level, '{winner.xp} XP'] };
    case 'birthday':
      return { progress: wayToNext(level), bigNumber: words.bigNumber!, chips: ['{server.name}', level] };
  }
}
