// The fields added for growth, by name and by the place each was added. Tests that compare a whole game with one
// made before growth set these aside first.

import type { GameState } from '../src/engine/types';

/** Fields of the game added for growth. */
export const NEW_GAME_FIELDS = ['salt', 'presses', 'stones', 'catalysts', 'runDay', 'run', 'request', 'lastRequestDay', 'temperCard', 'mendDay'];
/** Fields of a hero added for growth. */
export const NEW_HERO_FIELDS = ['hallmarks', 'hallmarkOffer', 'favour', 'giftsKnown', 'giftDay', 'daysOut', 'hurtUntil', 'lastRise'];
/** Fields of a climb's outcome added for growth. Each is left out when empty, but a filled one is new too. */
export const NEW_OUTCOME_FIELDS = ['used', 'grew', 'marks', 'stones'];
/** Fields of a hero inside a climb added for growth. */
export const NEW_CLIMB_HERO_FIELDS = ['marks', 'marksUsed'];

const drop = (o: unknown, keys: string[]): Record<string, unknown> => {
  const out = { ...(o as Record<string, unknown>) };
  for (const k of keys) delete out[k];
  return out;
};

/** The game with every field added for growth taken out, in the places where each was added. */
export function withoutNewFields(state: GameState): unknown {
  const g = drop(state, NEW_GAME_FIELDS);
  g.roster = state.roster.map((h) => drop(h, NEW_HERO_FIELDS));
  if (state.climb) g.climb = { ...state.climb, heroes: state.climb.heroes.map((h) => drop(h, NEW_CLIMB_HERO_FIELDS)) };
  if (state.lastResult) g.lastResult = { ...state.lastResult, outcome: drop(state.lastResult.outcome, NEW_OUTCOME_FIELDS) };
  return g;
}
