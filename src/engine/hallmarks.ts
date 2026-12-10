// Hallmarks: rare traits a hero holds. Not built yet: nobody holds one, nothing is offered, and nothing acts.

import type { Action, ClimbOutcome, GameState, HeroState } from './types';

/** The floor whose clear wakes hallmarks. */
export const HALLMARK_FLOOR = 6;

/** Hallmark slots by current star, for stars 1 to 7. */
const SLOTS = [0, 0, 0, 1, 2, 3, 4];

/** The hallmark of a hero's own, worked out from who they are. Null for none. */
export function ownHallmark(_hero: HeroState): string | null {
  return null;
}

/** True once the floor that wakes hallmarks has been cleared. */
export function awake(state: GameState): boolean {
  return state.highestFloor >= HALLMARK_FLOOR;
}

/** The hallmark ids awake for this hero in a fight. */
export function hallmarksOf(_state: GameState, _hero: HeroState): string[] {
  return [];
}

/** How many hallmark slots a hero of this star has. */
export function slotsAt(star: number): number {
  return SLOTS[star - 1] ?? 0;
}

/** The two hallmarks offered when a slot opens at this star. */
export function drawOffer(_state: GameState, _hero: HeroState, _star: number): string[] {
  return [];
}

/** Handles the action 'pickHallmark'. */
export function hallmarkAct(state: GameState, _action: Action): GameState {
  return state;
}

/** A loaded hero with the two hallmark fields in their shape: a list of ids with no repeats, and an offer of ids or null. */
export function repairHallmarks(hero: HeroState): HeroState {
  const ids = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
  const hallmarks = ids(hero.hallmarks) ? [...new Set(hero.hallmarks)] : [];
  const hallmarkOffer = ids(hero.hallmarkOffer) ? hero.hallmarkOffer : null;
  const same = ids(hero.hallmarks) && hallmarks.length === hero.hallmarks.length && hallmarkOffer === hero.hallmarkOffer;
  return same ? hero : { ...hero, hallmarks, hallmarkOffer };
}

/** Notes hallmarks that showed themselves on this climb. Called once the climb has been folded into the game. */
export function afterClimbMarks(state: GameState, _outcome: ClimbOutcome): GameState {
  return state;
}

/** Points off the chance to be hurt on a stone run, for this party. */
export function runEase(_state: GameState, _ids: string[]): number {
  return 0;
}

/** True if pushed training never strains this hero. */
export function noStrain(_state: GameState, _hero: HeroState): boolean {
  return false;
}
