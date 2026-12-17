import type { CardsAnswer } from 'bot/api';
import type { CardKind } from 'bot/cards';
import { useMemo } from 'react';

import { drawCard } from '@/app/dashboard/[serverId]/actions';
import type { CardTools } from '@/lib/placeholders';

/** What the messages of a page need for drawn cards, by their kinds. The same while the page is open, so a card is only drawn again when it changes. */
export function useCardTools<Kind extends CardKind>(serverId: string, { presets, starts, options, newLine }: CardsAnswer<Kind>): Record<Kind, CardTools> {
  return useMemo(() => {
    const toolsOf = (kind: Kind): CardTools => ({
      kind,
      serverId,
      options,
      newLine,
      presets: presets[kind],
      starts: starts[kind],
      draw: (card) => drawCard(serverId, { kind, card }),
    });
    return Object.fromEntries((Object.keys(presets) as Kind[]).map((kind) => [kind, toolsOf(kind)])) as Record<Kind, CardTools>;
  }, [serverId, presets, starts, options, newLine]);
}
