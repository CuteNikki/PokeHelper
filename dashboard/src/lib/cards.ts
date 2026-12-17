'use client';

import type { ApiErrorCode, WelcomeCardAnswer } from 'bot/api';
import type { Card, CardOptions } from 'bot/cards';
import { useEffect, useState } from 'react';

import type { CardTools } from '@/lib/placeholders';

/** How long after a change the card is drawn, so dragging a slider doesn't draw every step. */
const DRAW_DELAY = 350;
/** How many drawn cards are kept, so going back to a look shows it right away. */
const KEPT = 30;

const drawn = new Map<string, WelcomeCardAnswer>();

function keep(key: string, answer: WelcomeCardAnswer) {
  drawn.delete(key);
  drawn.set(key, answer);
  if (drawn.size > KEPT) drawn.delete(drawn.keys().next().value!);
}

export interface DrawnCard {
  /** The last one drawn, shown while a newer one is drawn. */
  answer: WelcomeCardAnswer | null;
  isDrawing: boolean;
  error: ApiErrorCode | null;
}

/** A card drawn by the bot, with whoever looks as the member, again a moment after each change. */
export function useDrawnCard(card: Card | null, tools: CardTools | undefined): DrawnCard {
  const key = card && JSON.stringify(card);
  // The last drawing that came back, for the card it was of
  const [last, setLast] = useState<{ key: string; answer: WelcomeCardAnswer | null; error: ApiErrorCode | null } | null>(null);
  const known = key ? drawn.get(key) : undefined;

  useEffect(() => {
    if (!key || !tools || !card || drawn.has(key)) return;
    let isCurrent = true;
    const timer = setTimeout(async () => {
      const result = await tools.draw(card).catch(() => ({ error: 'unavailable' }) as const);
      if (!isCurrent) return;
      if ('error' in result) return setLast((before) => ({ key, answer: before?.answer ?? null, error: result.error }));
      keep(key, result.answer);
      setLast({ key, answer: result.answer, error: null });
    }, DRAW_DELAY);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
    // The key is the card, which is a new object after every change even when it's the same
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tools]);

  if (!key) return { answer: null, isDrawing: false, error: null };
  if (known) return { answer: known, isDrawing: false, error: null };
  const isBack = last?.key === key;
  return { answer: last?.answer ?? null, isDrawing: !isBack, error: isBack ? last.error : null };
}

/** A font of the designer, or the first one for one it doesn't have. */
export const fontOf = ({ fonts }: CardOptions, id: string) => fonts.find((font) => font.id === id) ?? fonts[0];

/** The weight a font has that's closest to the one asked for, as a font only has some. */
export const nearestWeight = (options: CardOptions, font: string, weight: number) =>
  (fontOf(options, font).weights as readonly number[]).reduce((best, each) => (Math.abs(each - weight) < Math.abs(best - weight) ? each : best));

/** The CSS aspect ratio of a card. */
export const cardRatio = ({ size }: CardOptions) => `${size.width} / ${size.height}`;
