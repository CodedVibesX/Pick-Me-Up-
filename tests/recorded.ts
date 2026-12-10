// The recorded run: 40 careful games from new games, each folded into a short mark of how it ended.
// The marks are kept in tests/fixtures/recorded-run.json. The same games played today must end the same.
// It was first taken before growth existed, to prove that the ground laid for growth changed nothing.
// Now it holds the whole game as it plays, so a change that nobody meant shows up at once.
// When play changes on purpose, take it again:
//   WRITE_RECORDED=1 npx vitest run tests/growth-skeleton.test.ts

import { carefulGame } from './campaign';
import type { GameState } from '../src/engine/types';

export const RECORD_GAMES = 40;
export const RECORD_CLIMBS = 150;

/** JSON with the keys of every object in sorted order, so the order in which fields were made does not count. */
function sortedJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v).sort()) out[k] = (v as Record<string, unknown>)[k];
    return out;
  });
}

/** A short mark of a game: the length of its text and an FNV 1a hash of it. */
export function shortHash(state: GameState): string {
  const text = sortedJson(state);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return text.length + '.' + (h >>> 0).toString(16).padStart(8, '0');
}

/** Plays the 40 games, from seed 1 on, and gives the mark of each end. */
export function recordRun(): string[] {
  const out: string[] = [];
  for (let seed = 1; seed <= RECORD_GAMES; seed++) out.push(shortHash(carefulGame(seed, RECORD_CLIMBS)));
  return out;
}
