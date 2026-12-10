// Levels, experience and the four numbers. Pure functions; every roll goes through the rng.

import { leanOf, type Lean } from './lean';
import { nextFloat } from './rng';
import type { HeroState, RngState, Role, Stats } from './types';

/** Highest level a hero can reach, by the hero's current star. */
export const LEVEL_CAP: Record<number, number> = { 1: 20, 2: 30, 3: 40, 4: 50, 5: 60, 6: 80, 7: 100 };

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
export const GROWTH_LEAN: Record<Role, Stats> = {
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

/** The ends of the growth table. A lean never takes a number past them. */
const LEAN_LOW = -2;
const LEAN_HIGH = 2;

/**
 * One level of growth: each number gains 0, 1 or 2, weighted by role. With a lean of the hero's own, the number in
 * up grows as if its role lean were one step higher and the number in down one step lower, each held inside the
 * table. The dice are drawn four times either way.
 */
export function growStats(stats: Stats, role: Role, rng: RngState, lean?: Lean | null): [Stats, RngState] {
  let r = rng;
  const out: Stats = { ...stats };
  for (const key of STAT_KEYS) {
    let step = GROWTH_LEAN[role][key];
    if (lean && key === lean.up) step = Math.min(LEAN_HIGH, step + 1);
    if (lean && key === lean.down) step = Math.max(LEAN_LOW, step - 1);
    const [p0, p1] = GROWTH_ODDS[step];
    let f: number;
    [f, r] = nextFloat(r);
    out[key] += f < p0 ? 0 : f < p0 + p1 ? 1 : 2;
  }
  return [out, r];
}

/** The level from which a hero's own lean shapes growth. */
export const LEAN_FROM_LEVEL = 6;

/**
 * Adds XP and levels up while there is enough and the hero is under the cap for their current star.
 * From level 6 the hero's own lean shapes each level's growth. What the last level added is kept in lastRise,
 * in the order strength, agility, intelligence, stamina. A hero who gains no level keeps lastRise as it was.
 */
export function gainXp(hero: HeroState, amount: number, rng: RngState): [HeroState, RngState, number] {
  let r = rng;
  let stats: Stats = { ...hero.stats };
  let level = hero.level;
  let xp = hero.xp + Math.max(0, Math.floor(amount));
  const cap = LEVEL_CAP[hero.star] ?? LEVEL_CAP[1];
  let gained = 0;
  let lastRise = hero.lastRise;
  while (level < cap && xp >= xpToNext(level, hero.birthStar)) {
    xp -= xpToNext(level, hero.birthStar);
    level += 1;
    gained += 1;
    const before = stats;
    [stats, r] = growStats(stats, hero.role, r, level >= LEAN_FROM_LEVEL ? leanOf(hero) : null);
    lastRise = [stats.strength - before.strength, stats.agility - before.agility, stats.intelligence - before.intelligence, stats.stamina - before.stamina];
  }
  return [{ ...hero, stats, level, xp, lastRise }, r, gained];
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
