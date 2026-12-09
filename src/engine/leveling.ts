// Levels, experience and the four numbers. Pure functions; every roll goes through the rng.

import { nextFloat } from './rng';
import type { HeroState, RngState, Role, Stats } from './types';

/** Highest level a hero can reach, by the hero's current star. */
export const LEVEL_CAP: Record<number, number> = { 1: 20, 2: 30, 3: 40, 4: 50, 5: 60, 6: 80 };

const STAT_KEYS: (keyof Stats)[] = ['strength', 'intelligence', 'stamina', 'agility'];

/** XP needed to go from this level to the next. Higher birth stars need more. */
export function xpToNext(level: number, birthStar: number): number {
  return Math.round(100 * level * (1 + 0.25 * (birthStar - 1)));
}

/** The four numbers of a fresh hero by birth star, before the role tilt. 1 and 2 stay for spare hands and old records. */
export const BASE_BY_STAR: Record<number, number> = { 1: 10, 2: 12, 3: 14, 4: 17, 5: 20 };

const ROLE_TILT: Record<Role, Partial<Stats>> = {
  front: { stamina: 2, intelligence: -1 },
  back: { agility: 2, stamina: -1 },
  medic: { intelligence: 1, stamina: 1, strength: -1 },
  scout: { agility: 2, strength: -1 },
  caster: { intelligence: 2, strength: -1 },
};

/** A fresh hero's four numbers. */
export function baseStats(birthStar: number, role: Role): Stats {
  const star = Math.min(5, Math.max(1, Math.round(birthStar)));
  const base = BASE_BY_STAR[star];
  const tilt = ROLE_TILT[role];
  return {
    strength: base + (tilt.strength ?? 0),
    intelligence: base + (tilt.intelligence ?? 0),
    stamina: base + (tilt.stamina ?? 0),
    agility: base + (tilt.agility ?? 0),
  };
}

/** Per role lean for growth: 1 grows faster, minus 1 slower, 0 even. Each role sums to 0. */
const GROWTH_LEAN: Record<Role, Stats> = {
  front: { strength: 1, intelligence: -1, stamina: 1, agility: -1 },
  back: { strength: 1, intelligence: -1, stamina: -1, agility: 1 },
  medic: { strength: -1, intelligence: 1, stamina: 1, agility: -1 },
  scout: { strength: 0, intelligence: -1, stamina: -1, agility: 2 },
  caster: { strength: -1, intelligence: 1, stamina: -1, agility: 1 },
};

/** Chances of gaining 0, 1 or 2, by lean. Means: 0.5, 0.75, 1, 1.25, 1.5. */
const GROWTH_ODDS: Record<number, [number, number]> = {
  [-2]: [0.55, 0.4],
  [-1]: [0.4, 0.45],
  [0]: [0.25, 0.5],
  [1]: [0.15, 0.45],
  [2]: [0.1, 0.3],
};

/** One level of growth: each number gains 0, 1 or 2, weighted by role. */
export function growStats(stats: Stats, role: Role, rng: RngState): [Stats, RngState] {
  let r = rng;
  const out: Stats = { ...stats };
  for (const key of STAT_KEYS) {
    const [p0, p1] = GROWTH_ODDS[GROWTH_LEAN[role][key]];
    let f: number;
    [f, r] = nextFloat(r);
    out[key] += f < p0 ? 0 : f < p0 + p1 ? 1 : 2;
  }
  return [out, r];
}

/** Adds XP and levels up while there is enough and the hero is under the cap for their current star. */
export function gainXp(hero: HeroState, amount: number, rng: RngState): [HeroState, RngState, number] {
  let r = rng;
  let stats: Stats = { ...hero.stats };
  let level = hero.level;
  let xp = hero.xp + Math.max(0, Math.floor(amount));
  const cap = LEVEL_CAP[hero.star] ?? LEVEL_CAP[1];
  let gained = 0;
  while (level < cap && xp >= xpToNext(level, hero.birthStar)) {
    xp -= xpToNext(level, hero.birthStar);
    level += 1;
    gained += 1;
    [stats, r] = growStats(stats, hero.role, r);
  }
  return [{ ...hero, stats, level, xp }, r, gained];
}

/** The level a hero would reach with this much more XP. No dice: only the count of levels. */
export function levelAfter(hero: HeroState, amount: number): number {
  let level = hero.level;
  let xp = hero.xp + Math.max(0, Math.floor(amount));
  const cap = LEVEL_CAP[hero.star] ?? LEVEL_CAP[1];
  while (level < cap && xp >= xpToNext(level, hero.birthStar)) {
    xp -= xpToNext(level, hero.birthStar);
    level += 1;
  }
  return level;
}

export function maxHpOf(hero: HeroState): number {
  return 30 + hero.stats.stamina * 3;
}
