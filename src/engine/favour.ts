// Favour fills the bond with the Master toward its next step, and the soft cost of a mood that never pushes
// anyone into refusing. Pure functions on one hero.

import { LOW_MOOD } from './bonds';
import type { HeroState } from './types';

/** Points of favour that take the bond from 0 to 1, from 1 to 2, and from 2 to 3. */
export const FAVOUR_FILL = [3, 5, 8];

/** The bond favour can raise it to. Past this only other things raise it. */
const FAVOUR_TOP = FAVOUR_FILL.length;

/**
 * Adds favour, or takes it with a number under 0. Favour is never under 0. While the bond is under 3 and favour
 * reaches the fill for that step, the bond rises by one and the fill is spent. At a bond of 3 or more favour stays 0.
 */
export function withFavour(hero: HeroState, n: number): HeroState {
  let bond = hero.bond;
  let favour = Math.max(0, hero.favour + n);
  while (bond < FAVOUR_TOP && favour >= FAVOUR_FILL[bond]) {
    favour -= FAVOUR_FILL[bond];
    bond += 1;
  }
  if (bond >= FAVOUR_TOP) favour = 0;
  return { ...hero, bond, favour };
}

/** How full the bond meter is toward its next step, from 0 to 1. Full at a bond of 3 or more. */
export function favourShare(hero: HeroState): number {
  if (hero.bond >= FAVOUR_TOP) return 1;
  return Math.min(1, Math.max(0, hero.favour / FAVOUR_FILL[Math.max(0, hero.bond)]));
}

/**
 * Takes n mood, but never takes a hero who is at the refusal line or over it to under it, and never raises anyone.
 * A hero already under the line loses nothing more.
 */
export function softCost(hero: HeroState, n: number): HeroState {
  const morale = Math.min(hero.morale, Math.max(LOW_MOOD, hero.morale - Math.max(0, n)));
  return morale === hero.morale ? hero : { ...hero, morale };
}
