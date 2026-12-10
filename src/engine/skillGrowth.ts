// Skills that grow by use in a climb. Not built yet: no skill grows.

import type { ClimbOutcome, GameState } from './types';

/** One point of progress paid by use, with the rank reached if one was. */
export interface Grew {
  heroId: string;
  skillId: string;
  rank?: number;
}

/** Pays progress for skills used on this climb. Called once the climb has been folded into the game. */
export function afterClimbSkills(state: GameState, _outcome: ClimbOutcome): { state: GameState; grew: Grew[] } {
  return { state, grew: [] };
}
