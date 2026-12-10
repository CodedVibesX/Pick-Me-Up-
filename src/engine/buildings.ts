// Buildings the Master can raise or buy, and what they do. Not built yet: nothing can be bought, and nothing
// adds a bed.

import type { DayCause, DayTurn } from './dayHook';
import type { Action, GameState } from './types';

/** Handles the actions 'upgradeBuilding', 'buyRing', 'makeCatalyst' and 'mend'. */
export function buildingAct(state: GameState, _action: Action): GameState {
  return state;
}

/**
 * A loaded game with every building level a whole number of 1 or more. A level that is not a number becomes 1.
 * Buildings that are not a list of levels at all are left for the save check to find.
 */
export function repairBuildings(game: GameState): GameState {
  const b = game.buildings;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return game;
  let changed = false;
  const buildings: Record<string, number> = {};
  for (const [name, level] of Object.entries(b)) {
    const sound = Number.isInteger(level) && level >= 1 ? level : Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
    if (sound !== level) changed = true;
    buildings[name] = sound;
  }
  return changed ? { ...game, buildings } : game;
}

/** What buildings do when a day turns. */
export function buildingsOnDay(state: GameState, _prior: GameState, _cause: DayCause): DayTurn {
  return { state, lines: [] };
}

/** Beds the buildings add to the one pool. */
export function bedsBonus(_state: GameState): number {
  return 0;
}
