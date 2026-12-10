// Tempering: a named hero's star rises by one at the Tempering House. The birth star never changes.
// Pure functions. Nothing here draws from the game's dice.

import { castById } from '../data/cast';
import { countWord, PRIDE_MEMORY, TEMPER_MEMORY } from '../data/temperLines';
import type { DayCause, DayTurn } from './dayHook';
import { softCost } from './favour';
import { drawOffer } from './hallmarks';
import type { Action, GameState, HeroState, Stats, Stone, TemperCard } from './types';

/** What one step of tempering asks and gives, by the star it reaches. */
export interface TemperStep {
  /** The level the hero must have reached. */
  level: number;
  /** The rank one shown skill must have reached. */
  rank: number;
  /** How many of each of the three stones it takes. */
  stones: number;
  /** How many catalysts it takes. */
  catalysts: number;
  /** How much each of the four numbers rises. */
  rise: number;
}

/** Every step of tempering, by the star it reaches. The one place a tuner changes them. There is no step past 6. */
export const TEMPER_STEPS: Record<number, TemperStep> = {
  4: { level: 5, rank: 2, stones: 1, catalysts: 1, rise: 1 },
  5: { level: 10, rank: 4, stones: 2, catalysts: 1, rise: 1 },
  6: { level: 16, rank: 6, stones: 4, catalysts: 1, rise: 2 },
};

/** Mood a climber loses when a trainee of the same role is tempered past them. Never under the refusal line. */
export const PRIDE_COST = 10;

/** The flag set once the Tempering House is lit. It stays lit for good. */
export const LIT_FLAG = 'tempering.lit';
/** The flag set once the warden has said his sentence on a card. */
export const WARDEN_TEMPER_FLAG = 'tempering.warden';

/** The kinds of a need, in the order the screens list them. */
export type NeedKind = 'level' | 'rank' | Stone | 'catalyst';

export interface Need {
  kind: NeedKind;
  have: number;
  need: number;
}

/** Why a tempering cannot happen now, apart from what the hero still lacks. */
export type Blocker = 'gone' | 'spare' | 'top' | 'phase' | 'climb' | 'run' | 'card' | 'hurt' | 'refusing' | 'sheared';

export interface TemperNeeds {
  id: string;
  /** The star the hero has now. */
  from: number;
  /** The star the next step reaches, or null when there is no next step. */
  to: number | null;
  step: TemperStep | null;
  /** Each need with what the hero has and what is asked. Empty when there is no step. */
  needs: Need[];
  /** The first thing that stops it now, apart from the needs, or null. */
  blocker: Blocker | null;
  /** True when every need is met, whatever blocks it. */
  met: boolean;
}

const STONES: Stone[] = ['ember', 'tide', 'gale'];
const STAT_KEYS: (keyof Stats)[] = ['strength', 'intelligence', 'stamina', 'agility'];

/** The highest rank among the hero's shown skills. A skill the Master has not seen is not counted. */
export function bestRank(hero: HeroState): number {
  const def = castById(hero.id);
  const own = def ? new Set(def.skills.map((s) => s.id)) : null;
  let best = 0;
  for (const [id, rank] of Object.entries(hero.skillRanks)) {
    if (own && !own.has(id)) continue;
    if (Number.isFinite(rank) && rank > best) best = rank;
  }
  return best;
}

/** True when this hero is hurt, by a strain or by a run that is not over yet. */
const isHurt = (state: GameState, hero: HeroState) => hero.hurt || hero.hurtUntil > state.day;

/** The blocker that belongs to the hero, or to the game, before the needs are read. */
function blockerOf(state: GameState, hero: HeroState | undefined, to: number | null): Blocker | null {
  if (!hero) return 'gone';
  if (!hero.named) return 'spare';
  if (to === null) return 'top';
  if (state.phase !== 'hall') return 'phase';
  if (state.climb) return 'climb';
  if (state.run) return 'run';
  if (state.temperCard) return 'card';
  if (isHurt(state, hero)) return 'hurt';
  if (hero.refusing.length > 0) return 'refusing';
  if (hero.fracture >= 5) return 'sheared';
  return null;
}

/** What this hero's next tempering asks, what they have, and what stops it. Pure, for the screens. */
export function temperNeeds(state: GameState, hero: HeroState): TemperNeeds {
  const live = state.roster.find((h) => h.id === hero.id);
  const from = (live ?? hero).star;
  const step = TEMPER_STEPS[from + 1] ?? null;
  const to = step ? from + 1 : null;
  const needs: Need[] = step
    ? [
        { kind: 'level', have: (live ?? hero).level, need: step.level },
        { kind: 'rank', have: bestRank(live ?? hero), need: step.rank },
        ...STONES.map((k): Need => ({ kind: k, have: state.stones[k] ?? 0, need: step.stones })),
        { kind: 'catalyst', have: state.catalysts, need: step.catalysts },
      ]
    : [];
  const met = !!step && !!live && live.named && needs.every((n) => n.have >= n.need);
  return { id: hero.id, from, to, step, needs, blocker: blockerOf(state, live, to), met };
}

/** True when this hero can be tempered right now: every need met and nothing in the way. */
export function canTemper(state: GameState, hero: HeroState): boolean {
  const n = temperNeeds(state, hero);
  return n.met && n.blocker === null;
}

/** True when some living named hero meets every need of their next step, whatever else is in the way now. */
export function someoneQualifies(state: GameState): boolean {
  return state.roster.some((h) => h.named && temperNeeds(state, h).met);
}

/** True once the Tempering House has been lit, or while some hero qualifies. */
export function isLit(state: GameState): boolean {
  return state.flags.includes(LIT_FLAG) || someoneQualifies(state);
}

/**
 * The climbers whose pride a tempering of this hero would hurt: when the hero is a trainee, every living named
 * climber of the same role whose star is lower than the hero's next star. The screen names them before the press.
 */
export function prideTargets(state: GameState, hero: HeroState): HeroState[] {
  if (hero.climber || !hero.named) return [];
  const to = hero.star + 1;
  return state.roster.filter((h) => h.id !== hero.id && h.named && h.climber && h.role === hero.role && h.star < to);
}

const withFlag = (state: GameState, flag: string): GameState => (state.flags.includes(flag) ? state : { ...state, flags: [...state.flags, flag] });
const remembered = (hero: HeroState, line: string): HeroState => ({ ...hero, memory: [...hero.memory, line].slice(-40) });

/** Tempers one hero. Gives the state back unchanged when it cannot be done. */
function temper(state: GameState, id: string): GameState {
  const hero = state.roster.find((h) => h.id === id);
  if (!hero || !canTemper(state, hero)) return state;
  const from = hero.star;
  const to = from + 1;
  const step = TEMPER_STEPS[to];
  const first = !hero.sawEditedVision;

  const stats = { ...hero.stats };
  for (const k of STAT_KEYS) stats[k] += step.rise;
  const tempered: HeroState = remembered({ ...hero, star: to, stats, sawEditedVision: true }, TEMPER_MEMORY.split('{count}').join(countWord(to)));

  // Pride: a trainee tempered past a climber of the same role costs that climber some mood, once.
  const hurtPride = new Set(prideTargets(state, hero).map((h) => h.id));
  const prideLine = PRIDE_MEMORY.split('{name}').join(hero.name);
  const roster = state.roster.map((h) => {
    if (h.id === id) return tempered;
    if (hurtPride.has(h.id)) return remembered(softCost(h, PRIDE_COST), prideLine);
    return h;
  });

  const stones = { ...state.stones };
  for (const k of STONES) stones[k] = (stones[k] ?? 0) - step.stones;
  let next: GameState = { ...state, roster, stones, catalysts: state.catalysts - step.catalysts };

  // The new slot gets a choice of two, if the hallmarks have two to give.
  const drawn = drawOffer(next, tempered, to);
  const offer = Array.isArray(drawn) ? drawn.filter((x) => typeof x === 'string').slice(0, 2) : [];
  if (offer.length > 0) next = { ...next, roster: next.roster.map((h) => (h.id === id ? { ...h, hallmarkOffer: offer } : h)) };

  // A house that has tempered someone stays lit, whether or not a day has turned since it first could.
  next = withFlag(next, LIT_FLAG);
  const wardenAside = !state.flags.includes(WARDEN_TEMPER_FLAG);
  if (wardenAside) next = withFlag(next, WARDEN_TEMPER_FLAG);
  const card: TemperCard = { id, from, to, rose: step.rise, offer, first, wardenAside };
  return { ...next, temperCard: card };
}

/** Closes the card. Not while the hero on it still holds a choice of two: the choice is made on the card. */
function clearCard(state: GameState): GameState {
  const card = state.temperCard;
  if (!card) return state;
  const hero = state.roster.find((h) => h.id === card.id);
  if (hero && hero.hallmarkOffer && hero.hallmarkOffer.length > 0) return state;
  return { ...state, temperCard: null };
}

/** Handles the actions 'temper' and 'clearTemperCard'. */
export function temperAct(state: GameState, action: Action): GameState {
  if (action.type === 'temper') return temper(state, action.id);
  if (action.type === 'clearTemperCard') return clearCard(state);
  return state;
}

/**
 * Closes the card whose hero is gone: bound, dead on a climb, or otherwise off the roster. Every action passes
 * through this, so the card never outlives its hero and a save loads back as it was. The choice of two was kept on
 * the hero, so it went with them.
 */
export function temperingAfter(state: GameState): GameState {
  const card = state.temperCard;
  if (!card || state.roster.some((h) => h.id === card.id)) return state;
  return { ...state, temperCard: null };
}

/** Is this a card the screens can draw, about a hero who is still here? */
function cardSound(game: GameState, c: TemperCard): boolean {
  return (
    typeof c.id === 'string' &&
    game.roster.some((h) => h.id === c.id) &&
    Number.isInteger(c.from) && Number.isInteger(c.to) && c.from >= 1 && c.to === c.from + 1 && c.to <= 7 &&
    Number.isInteger(c.rose) && c.rose >= 0 &&
    Array.isArray(c.offer) && c.offer.length <= 2 && c.offer.every((x) => typeof x === 'string') &&
    typeof c.first === 'boolean' && typeof c.wardenAside === 'boolean'
  );
}

/** Makes the tempering parts of a loaded game sound: a card that is not sound, or whose hero is gone, is closed. */
export function repairTempering(game: GameState): GameState {
  const c = game.temperCard;
  if (c === null || c === undefined) return c === null ? game : { ...game, temperCard: null };
  return typeof c === 'object' && cardSound(game, c) ? game : { ...game, temperCard: null };
}

/** At a day turn: the first time some hero qualifies, the Tempering House is lit for good and the report says so once. */
export function temperOnDay(state: GameState, _prior: GameState, _cause: DayCause): DayTurn {
  if (state.flags.includes(LIT_FLAG) || !someoneQualifies(state)) return { state, lines: [] };
  // The line names the first hero on the roster who is ready, so the report can say who.
  const ready = state.roster.find((h) => h.named && temperNeeds(state, h).met)!;
  return { state: withFlag(state, LIT_FLAG), lines: [{ kind: 'lit', id: ready.id }] };
}
