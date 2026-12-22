import type { User } from 'discord.js';

import type { Access } from 'api/access';
import { birthdayExample } from 'api/birthdays';
import { asCard } from 'api/cards';
import { asFields, asOneOf } from 'api/content';
import { ApiError } from 'api/error';
import { levelingCardValues } from 'api/levelingMessages';
import type { CardDrawAnswer } from 'api/types';

import { type Card, CARD_KINDS, type CardKind, type CardProblem, cardTexts } from 'utility/cards/card';
import { cardBannerOf } from 'utility/cards/message';
import { renderCard } from 'utility/cards/render';
import { needsBanner, resolveCard } from 'utility/cards/resolve';
import { SECOND } from 'utility/duration';
import { guildTranslate } from 'utility/i18next';
import { takeBurst } from 'utility/rateLimit';
import { placeholderValues, placeholderValuesOf } from 'utility/welcome/message';
import type { PlaceholderValues } from 'utility/welcome/placeholders';

/** How often someone's cards are drawn while they design one, which the designer asks for a moment after each change. */
const CARD_LIMIT = { uses: 60, window: 10 * SECOND };

/** An example of a kind of message for its card, about whoever asks, or about the server for a custom message. */
async function exampleFor(access: Access, kind: CardKind, card: Card): Promise<{ values: PlaceholderValues; user: User }> {
  const { guild, member } = access;
  const { user } = member;
  switch (kind) {
    case 'welcome':
    case 'leave':
      return { values: await placeholderValues(member, cardTexts(card)), user };
    case 'levelUp':
    case 'weekly':
    case 'monthly':
    case 'round':
      return { values: await levelingCardValues(access, kind), user };
    case 'birthday':
      return { values: birthdayExample(await placeholderValues(member, cardTexts(card)), null), user };
    case 'custom': {
      const bot = guild.client.user;
      return { values: await placeholderValuesOf(guild, bot.id, []), user: bot };
    }
  }
}

/** A card as it is in the designer, drawn with an example of its message, as a picture the page shows right away. */
export async function drawCard(access: Access, body: unknown): Promise<CardDrawAnswer> {
  const { guild, member } = access;
  const input = asFields(body);
  const kind = asOneOf(CARD_KINDS)(input.kind);
  const card = asCard(input.card);
  if (takeBurst(`card:${guild.id}:${member.id}`, CARD_LIMIT) !== null) throw new ApiError('tooFast');
  const { values, user } = await exampleFor(access, kind, card);
  const problems: CardProblem[] = [];
  const banner = needsBanner(card) ? await cardBannerOf(user) : null;
  const picture = await renderCard(resolveCard(card, values, guildTranslate(guild), banner), problems, 'webp');
  return { picture: `data:image/webp;base64,${picture.toString('base64')}`, problems: [...new Set(problems)] };
}
