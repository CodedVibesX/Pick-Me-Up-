// The stone run: the daily door that brings stones home. Not built yet: no action starts one, and a run found
// in a save is kept only if it is sound.

import type { DayCause, DayTurn } from './dayHook';
import type { Action, GameState, RunState, Stone } from './types';

/** The floor whose first clear opens the door. */
export const RUN_FLOOR = 5;

const STONES: readonly Stone[] = ['ember', 'tide', 'gale'];
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

/** Handles the actions 'runStart', 'runOn' and 'runHome'. */
export function runAct(state: GameState, _action: Action): GameState {
  return state;
}

/** Is this a run the rules could carry on with: every field in its shape, and a party of one to three who live here? */
function runSound(game: GameState, v: unknown): v is RunState {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const r = v as Partial<RunState>;
  const living = new Set(game.roster.map((h) => h.id));
  return (
    isCount(r.day) &&
    STONES.includes(r.stone as Stone) &&
    isIds(r.party) && r.party.length >= 1 && r.party.length <= 3 && r.party.every((id) => living.has(id)) &&
    (r.part === 1 || r.part === 2) &&
    isIds(r.hurt) &&
    isCount(r.stones) &&
    Array.isArray(r.grew) && r.grew.every((g) => !!g && typeof g.id === 'string' && typeof g.skillId === 'string' && (g.rank === undefined || isCount(g.rank))) &&
    isIds(r.lines) &&
    typeof r.done === 'boolean'
  );
}

/** A loaded game with its run kept only if it is sound, and null otherwise. */
export function repairRun(game: GameState): GameState {
  const run = runSound(game, game.run) ? game.run : null;
  return run === game.run ? game : { ...game, run };
}

/** What the run does when a day turns. */
export function runOnDay(state: GameState, _prior: GameState, _cause: DayCause): DayTurn {
  return { state, lines: [] };
}
