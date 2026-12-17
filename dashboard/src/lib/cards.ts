'use client';

import type { ApiErrorCode, WelcomeCardAnswer } from 'bot/api';
import type { Card, CardOptions } from 'bot/cards';
import { useEffect, useRef, useState } from 'react';

import type { CardTools } from '@/lib/placeholders';

/** How long after a change the card is drawn at the earliest, so a slider being dragged is drawn as it goes, but not at every step. */
const DRAW_DELAY = 100;
/** How many drawn cards are kept, so going back to a look shows it right away. */
const KEPT = 30;

type DrawResult = { answer: WelcomeCardAnswer } | { error: ApiErrorCode };

const drawn = new Map<string, WelcomeCardAnswer>();
/** Cards being drawn, which the designer, the preview and the picture's field all show, so each is only asked for once. */
const drawing = new Map<string, Promise<DrawResult>>();

function keep(key: string, answer: WelcomeCardAnswer) {
  drawn.delete(key);
  drawn.set(key, answer);
  if (drawn.size > KEPT) drawn.delete(drawn.keys().next().value!);
}

function draw(key: string, card: Card, tools: CardTools): Promise<DrawResult> {
  const pending = drawing.get(key);
  if (pending) return pending;
  const result = tools
    .draw(card)
    .catch((): DrawResult => ({ error: 'unavailable' }))
    .finally(() => drawing.delete(key));
  drawing.set(key, result);
  return result;
}

export interface DrawnCard {
  /** The last one drawn, shown while a newer one is drawn. */
  answer: WelcomeCardAnswer | null;
  isDrawing: boolean;
  error: ApiErrorCode | null;
}

/**
 * A card drawn by the bot, with whoever looks as the member, a moment after it changes. Only one is drawn at a time, and when it's back
 * the card as it is by then, so a slider being dragged is drawn as it goes and changes made quickly don't wait in line.
 */
export function useDrawnCard(card: Card | null, tools: CardTools | undefined): DrawnCard {
  const key = card && JSON.stringify(card);
  // The last drawing that came back, for the card it was of
  const [last, setLast] = useState<{ key: string; answer: WelcomeCardAnswer | null; error: ApiErrorCode | null } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  // The card as it is now, which a drawing that was waiting draws instead of the one it was waiting for
  const latest = useRef({ key, card });
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const known = key ? drawn.get(key) : undefined;

  useEffect(() => {
    latest.current = { key, card };
  });

  useEffect(() => {
    // One that couldn't be drawn isn't asked for again until it changes. A change while one waits is drawn by that one
    if (!key || !tools || drawn.has(key) || isBusy || last?.key === key || waiting.current) return;
    waiting.current = setTimeout(async () => {
      waiting.current = null;
      const now = latest.current;
      if (!now.key || !now.card || drawn.has(now.key)) return;
      setIsBusy(true);
      const result = await draw(now.key, now.card, tools);
      if ('answer' in result) keep(now.key, result.answer);
      // Even when the card changed since, so the newest drawing shows while the next one is drawn
      setLast((before) =>
        'answer' in result ? { key: now.key!, answer: result.answer, error: null } : { key: now.key!, answer: before?.answer ?? null, error: result.error },
      );
      setIsBusy(false);
    }, DRAW_DELAY);
    // Not cancelled by a change, so a slider being dragged is still drawn every moment
  }, [key, tools, isBusy, last]);

  // Only when it's gone, as a drawing that already started still finishes, and its result is kept
  useEffect(
    () => () => {
      if (waiting.current) clearTimeout(waiting.current);
      // Mounted again, like React does in development, it has to be able to wait again
      waiting.current = null;
    },
    [],
  );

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
