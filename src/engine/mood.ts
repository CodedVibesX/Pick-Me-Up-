// Mood in the fight. Once floor 6 is cleared, a named hero who starts a climb with little heart fights worse:
// the fight reads this through fightMods.ts. No bond changes it.

import { OPENS } from './opens';
import type { GameState, HeroState } from './types';

/** Under this mood a named hero has Low Mood in a climb, once the rule is awake. */
export const LOW_MOOD_FIGHT = 40;
/** The floor whose clear wakes the rule. */
export const LOW_MOOD_FLOOR = OPENS.lowMood;

/** True if this hero starts a climb with Low Mood: floor 6 is cleared, the hero is named, and their mood is under 40. */
export function lowInFight(state: GameState, hero: HeroState): boolean {
  return state.highestFloor >= LOW_MOOD_FLOOR && hero.named && hero.morale < LOW_MOOD_FIGHT;
}
