// Requests: a hero asks the Master for something. Not built yet: nobody asks, and a request found in a save is
// kept only if it is sound and its hero lives.

import type { DayCause, DayTurn } from './dayHook';
import type { Action, ClimbSetup, GameState, RequestState } from './types';

/** Handles the action 'answerRequest'. */
export function requestsAct(state: GameState, _action: Action): GameState {
  return state;
}

/** Is this a request the rules could read, from a named hero who lives here? */
function requestSound(game: GameState, v: unknown): v is RequestState {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const r = v as Partial<RequestState>;
  return (
    typeof r.id === 'string' &&
    game.roster.some((h) => h.id === r.id && h.named) &&
    (r.kind === 'rest' || r.kind === 'thing' || r.kind === 'company') &&
    (r.what === undefined || typeof r.what === 'string') &&
    Number.isInteger(r.since) && (r.since as number) >= 0 &&
    typeof r.promised === 'boolean'
  );
}

/** A loaded game with its request kept only if it is sound, and null otherwise. */
export function repairRequests(game: GameState): GameState {
  const request = requestSound(game, game.request) ? game.request : null;
  return request === game.request ? game : { ...game, request };
}

/** What requests do when a day turns. */
export function requestsOnDay(state: GameState, _prior: GameState, _cause: DayCause): DayTurn {
  return { state, lines: [] };
}

/** Called once a climb has started, with the party that went. */
export function onClimbStart(state: GameState, _setup: ClimbSetup): GameState {
  return state;
}
