'use client';

import { createContext, useContext, useState } from 'react';

import { getLevelFromXP, levelProgress } from '@/lib/discord/xp';

/** The rooms to try, in their order. */
export const ROOMS = ['welcome', 'guess', 'counting', 'roles', 'pokedex', 'tickets'] as const;
export type Room = (typeof ROOMS)[number];

/** XP for trying something the first time, enough of it for level 3 with every room, and for doing it again. */
const FIRST = 150;
const AGAIN = 25;

/** Whoever plays around on the page, which is forgotten with it. */
interface Trainer {
  name: string;
  setName: (name: string) => void;
  /** The color of the role they picked last, for their name, like in Discord. */
  color: string | undefined;
  setColor: (color: string | undefined) => void;
  level: number;
  /** How far they are on the way to the next level, from 0 to 1. */
  progress: number;
  done: ReadonlySet<Room>;
  /** Gives XP for doing what a room is for. */
  play: (room: Room) => void;
}

const TrainerContext = createContext<Trainer | null>(null);

export function useTrainer() {
  const trainer = useContext(TrainerContext);
  if (!trainer) throw new Error('There is no TrainerProvider around this');
  return trainer;
}

export function TrainerProvider({ children }: { children: React.ReactNode }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>();
  const [{ xp, done }, setPlayed] = useState<{ xp: number; done: ReadonlySet<Room> }>({ xp: 0, done: new Set() });
  const play = (room: Room) =>
    setPlayed((before) => ({
      xp: before.xp + (before.done.has(room) ? AGAIN : FIRST),
      done: before.done.has(room) ? before.done : new Set(before.done).add(room),
    }));

  return (
    <TrainerContext value={{ name, setName, color, setColor, level: getLevelFromXP(xp), progress: levelProgress(xp), done, play }}>{children}</TrainerContext>
  );
}
