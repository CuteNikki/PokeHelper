import type { Messages } from 'next-intl';

import type { EditorTexts } from '@/lib/message';

/** A line that a placeholder puts in, to start from, with how many places a ranking has where it matters. */
export interface LineExample {
  name: string;
  description: string;
  line: string;
  places?: number;
}

type LineKind = keyof Messages['editor']['lineExample'];

/** How many places a ranking with a medal for each has. */
const MEDAL_PLACES = 3;
/** How many places a ranking that's like a scoreboard has. */
const SCOREBOARD_PLACES = 10;

/** Lines to start from, the default first. The ones for rewards and the age go in the middle of a text, so they have normal emoji and no small text. Ranking lines can come with how many places fit them, like three for medals. */
export function lineExamples(kind: LineKind, defaultLine: string, t: EditorTexts): LineExample[] {
  const example = (name: string, places?: number): LineExample => ({
    name: t(`lineExample.${kind}.${name}.name` as 'lineExample.ranking.default.name'),
    description: t(`lineExample.${kind}.${name}.about` as 'lineExample.ranking.default.about'),
    // Raw, as the lines have the placeholders' braces
    line: name === 'default' ? defaultLine : (t.raw(`lineExample.${kind}.${name}.line` as 'lineExample.ranking.medals.line') as string),
    places,
  });
  switch (kind) {
    case 'ranking':
      return [example('default'), example('medals', MEDAL_PLACES), example('scoreboard', SCOREBOARD_PLACES), example('small'), example('levels')];
    case 'rewards':
      return [example('default'), example('gift'), example('unlocked'), example('bag')];
    case 'age':
      return [example('default'), example('candles'), example('ordinal'), example('levelUp')];
  }
}
