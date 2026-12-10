// A hero's own way of growing from level 6: one number grows a little faster and one a little slower.
// A pure function of the hero id, the same in every game. The owner can set a hero by hand in src/data/leans.ts.

import { LEANS } from '../data/leans';
import { GROWTH_LEAN } from './leveling';
import { lot } from './lots';
import type { HeroState, Role, Stats } from './types';

/** One number that grows as if a step higher, and one as if a step lower. */
export interface Lean {
  up: keyof Stats;
  down: keyof Stats;
}

/** The four numbers in a fixed order, for the draw. */
const KEYS: (keyof Stats)[] = ['strength', 'agility', 'intelligence', 'stamina'];
/** The top of the growth table. A number already there cannot grow faster, so it is never the one that leans up. */
const TOP_STEP = 2;

/** The numbers a role leans up on most. A lean never slows one of these. */
export function roleTops(role: Role): (keyof Stats)[] {
  const lean = GROWTH_LEAN[role];
  const most = Math.max(...KEYS.map((k) => lean[k]));
  return KEYS.filter((k) => lean[k] === most);
}

/** The numbers this role may lean up on: any that is not already at the top of the table. */
function upChoices(role: Role): (keyof Stats)[] {
  return KEYS.filter((k) => GROWTH_LEAN[role][k] < TOP_STEP);
}

/** The numbers this role may lean down on, once up is chosen. */
function downChoices(role: Role, up: keyof Stats): (keyof Stats)[] {
  const tops = roleTops(role);
  return KEYS.filter((k) => k !== up && !tops.includes(k));
}

/** Is a lean from the table one the rules can use for this role? */
function usable(role: Role, l: { up: unknown; down: unknown } | undefined): l is Lean {
  if (!l || !KEYS.includes(l.up as keyof Stats) || !KEYS.includes(l.down as keyof Stats)) return false;
  return upChoices(role).includes(l.up as keyof Stats) && downChoices(role, l.up as keyof Stats).includes(l.down as keyof Stats);
}

/**
 * The lean of this hero, or null for a spare hand. First the table set by hand, if what it holds can be used for the
 * hero's role, else a draw keyed on the hero id alone. Up and down are always two different numbers, down is never
 * a number the role leans up on most, and up is never one already at the top of the table, so the total a level adds
 * stays the same on average.
 */
export function leanOf(hero: HeroState): Lean | null {
  if (!hero.named || !GROWTH_LEAN[hero.role]) return null;
  const set = LEANS[hero.id];
  if (usable(hero.role, set)) return { up: set.up, down: set.down };
  const ups = upChoices(hero.role);
  const up = ups[Math.floor(lot(0, 'lean', 'up', hero.id) * ups.length)];
  const downs = downChoices(hero.role, up);
  if (!up || downs.length === 0) return null;
  const down = downs[Math.floor(lot(0, 'lean', 'down', hero.id) * downs.length)];
  return { up, down };
}
