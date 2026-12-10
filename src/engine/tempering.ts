// Tempering: a named hero's star rises by one at the Tempering House. Not built yet: every function here
// leaves the game as it is.

import type { DayCause, DayTurn } from './dayHook';
import type { Action, GameState } from './types';

/** Handles the actions 'temper' and 'clearTemperCard'. */
export function temperAct(state: GameState, _action: Action): GameState {
  return state;
}

/** Makes the tempering parts of a loaded game sound. */
export function repairTempering(game: GameState): GameState {
  return game;
}

/** What tempering does when a day turns. */
export function temperOnDay(state: GameState, _prior: GameState, _cause: DayCause): DayTurn {
  return { state, lines: [] };
}
