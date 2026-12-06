// Seeded dice whose whole state is one number, so it can sit inside a save.
// Every roll returns the value and the next state. Nothing here is hidden.

import type { RngState } from './types';

export function seedRng(seed: number): RngState {
  return { s: seed | 0 };
}

/** A float in [0, 1) and the next state. */
export function nextFloat(rng: RngState): [number, RngState] {
  const s = (rng.s + 0x6d2b79f5) | 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, { s }];
}

/** An integer from lo to hi, both included. */
export function nextInt(rng: RngState, lo: number, hi: number): [number, RngState] {
  const [f, next] = nextFloat(rng);
  return [lo + Math.floor(f * (hi - lo + 1)), next];
}

/** True with the given chance, where chance is 0 to 1. */
export function nextChance(rng: RngState, chance: number): [boolean, RngState] {
  const [f, next] = nextFloat(rng);
  return [f < chance, next];
}

/** One item from a list that is not empty. */
export function nextPick<T>(rng: RngState, items: readonly T[]): [T, RngState] {
  const [i, next] = nextInt(rng, 0, items.length - 1);
  return [items[i], next];
}
