// Mood in the fight. Not built yet: nobody fights worse for their mood.

import type { GameState, HeroState } from './types';

/** Under this mood a named hero has Low Mood in a climb, once the rule is awake. */
export const LOW_MOOD_FIGHT = 40;

/** True if this hero starts a climb with Low Mood. */
export function lowInFight(_state: GameState, _hero: HeroState): boolean {
  return false;
}
