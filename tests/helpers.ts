// Shared makers for the tests, so a new field on a hero or a game is added in one place.

import { newGame, step } from '../src/engine/game';
import { blankHero } from '../src/engine/hero';
import type { Action, ClimbSetup, GameState, HeroState, Role } from '../src/engine/types';

/** A named climber at level 1 with 70 morale. The name is the id with a capital. */
export function makeHero(id: string, role: Role, star = 1, extra: Partial<HeroState> = {}): HeroState {
  return { ...blankHero({ id, name: id[0].toUpperCase() + id.slice(1), named: true, star, role }), morale: 70, climber: true, ...extra };
}

/** A game already in the Hall, with twelve beds and so six climber bunks. */
export function hall(roster: HeroState[], seed: number, extra: Partial<GameState> = {}): GameState {
  return { ...newGame(seed), phase: 'hall', dormLevel: 2, roster, everOwned: roster.filter((h) => h.named).map((h) => h.id), ...extra };
}

export function setupOf(floor: number, slots: string[], leader: string, extra: Partial<ClimbSetup> = {}): ClimbSetup {
  return { floor, slots: [...slots, '', '', '', '', ''].slice(0, 5) as ClimbSetup['slots'], leader, tactic: 'steady', scout: false, ...extra };
}

export const play = (state: GameState, actions: Action[]): GameState => actions.reduce((s, a) => step(s, a), state);

/** Takes one point from every hit and deals one. Only a floor's own rule can end a fight for this hero. */
export const wall = (id: string, role: Role = 'front') => makeHero(id, role, 1, { stats: { strength: 1, intelligence: 1, stamina: 200, agility: 10 } });

/** Breaks most things in one blow and takes one point from every hit. */
export const giant = (id: string, role: Role = 'front') => makeHero(id, role, 1, { stats: { strength: 90, intelligence: 90, stamina: 200, agility: 30 } });

/** Sends a party, lets the fight run to its end and reads the card. */
export const runClimb = (state: GameState, setup: ClimbSetup): GameState => play(state, [{ type: 'enterClimb', setup }, { type: 'climbSkip' }, { type: 'climbConclude' }]);

/** Sends a party, fights one round, calls it home and reads the card. Nobody sturdy dies of this. */
export const quickClimb = (state: GameState, setup: ClimbSetup): GameState =>
  play(state, [{ type: 'enterClimb', setup }, { type: 'climbRound' }, { type: 'climbRound', order: { type: 'retreat' } }, { type: 'climbConclude' }, { type: 'clearResult' }]);

/** The Master comes back on a later date, this many days running. Each visit turns one day. */
export function away(state: GameState, days = 1): GameState {
  let s = state.lastSeenDate ? state : step(state, { type: 'returnTo', today: '2030-01-01' });
  for (let i = 0; i < days; i++) {
    const d = new Date(s.lastSeenDate + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + 1);
    s = step(s, { type: 'returnTo', today: d.toISOString().slice(0, 10) });
  }
  return s;
}
