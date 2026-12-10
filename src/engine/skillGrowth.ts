// Skills that grow: what a rank is worth in a fight, what a skill with no number gains from rank, the second
// effect of a seasoned skill, and progress paid by use in a climb. Pure functions with no dice.
// Every number a tuner may want to change is in one of the tables at the top of this file.

import type { ClimbOutcome, GameState, SkillEffect } from './types';
import { OPENS } from './opens';
import { gainProgress, rankCap } from './progress';

// ----- the tables --------------------------------------------------------------

/**
 * What each rank adds to a skill's numbers. Ranks up to `turn` add `low` each, ranks past it add `high` each.
 * So rank 5 is 1.4 and rank 10 is 1.65.
 */
export const RANK_SLOPES = { low: 0.1, high: 0.05, turn: 5 };

/** The highest floor that must be cleared before a climb grows skills, or a skill's rank table or seasoned effect acts. */
export const GROWTH_FLOOR = OPENS.growth;

/**
 * What a skill with no number to grow gains from rank, keyed on the kind of effect.
 * watch: one more round of watching at each rank in `from`.
 * brace: it is laid when an ally is under `start` in 100 of their health, plus `step` for each rank above 1, to `most` at most.
 * save: the one reached gets `step` more on each roll of their death check for each rank above 1.
 * knot: the one kept up keeps 1 health, plus `step` in 100 of their full health for each rank above 1.
 * hold (a stagger with no power): one more lost turn from rank `from`.
 */
export const NO_NUMBER = {
  watch: { rounds: 2, from: [4, 8] },
  brace: { start: 35, step: 2, most: 45 },
  save: { step: 2 },
  knot: { step: 3 },
  hold: { from: 5, turns: 1 },
};

/**
 * What rank gives two of the five written skills that joined the fight later. The other three stay at rank 1.
 * soften: the share of the blow taken out, plus `step` for each rank above 1, to `most` at most. Read like any number.
 * door: from rank `from`, the holder loses `less` fewer turns after. A table like those above, so it waits for floor 6.
 */
export const WRITTEN_RANKS = {
  soften: { step: 0.03, most: 0.75 },
  door: { from: 5, less: 1 },
};

/** The share of a heavy blow a soften of this cut takes out, at this rank. */
export function softenCut(cut: number, rank: number): number {
  const s = WRITTEN_RANKS.soften;
  return Math.min(s.most, Math.max(cut, cut + s.step * (Math.max(1, rank) - 1)));
}

/** The turns a door's holder loses after, at this rank. */
export function doorRest(rest: number, rank: number): number {
  const d = WRITTEN_RANKS.door;
  return Math.max(0, rest - (rank >= d.from ? d.less : 0));
}

/** The rank from which a skill is seasoned and has a second small effect. */
export const SEASONED_FROM = 6;

/**
 * The second effect of a seasoned skill, keyed on the kind of effect.
 * strike: the target takes this share more from the next blow of anyone this round.
 * stagger: this many more lost turns, if the target is not a keeper.
 * mark: this many more rounds of the mark.
 * heal: the next most hurt ally gets this share of the heal.
 * guard: the back row takes this share of the cut too.
 * watch: the watcher takes this share less while watching.
 * brace, save and knot have none: their rank table already grows them.
 */
export const SEASONED = { strike: 0.1, stagger: 1, mark: 1, heal: 0.25, guard: 0.5, watch: 0.1 };

export type SeasonedKind = keyof typeof SEASONED;

// ----- what a rank is worth -------------------------------------------------------

/** The weight of a rank on a skill's numbers: 1 at rank 1, 1.4 at rank 5, 1.65 at rank 10. */
export function rankWeight(rank: number): number {
  const r = Math.max(1, rank);
  const low = Math.min(r, RANK_SLOPES.turn) - 1;
  const high = Math.max(0, r - RANK_SLOPES.turn);
  return 1 + RANK_SLOPES.low * low + RANK_SLOPES.high * high;
}

/** Rounds a watch lasts at this rank, counted as the round it is used and the next. */
export function watchRounds(rank: number): number {
  return NO_NUMBER.watch.rounds + NO_NUMBER.watch.from.filter((r) => rank >= r).length;
}

/** The share of an ally's health under which a brace is laid, at this rank. */
export function braceAt(rank: number): number {
  const b = NO_NUMBER.brace;
  return Math.min(b.most, b.start + b.step * (Math.max(1, rank) - 1)) / 100;
}

/** Points added to each roll of the death check of someone a save reached, at this rank. */
export function saveBonus(rank: number): number {
  return NO_NUMBER.save.step * (Math.max(1, rank) - 1);
}

/** The health a knot keeps someone at, at this rank. Never more than their full health. */
export function knotKeep(rank: number, maxHp: number): number {
  return Math.min(maxHp, 1 + Math.floor((maxHp * NO_NUMBER.knot.step * (Math.max(1, rank) - 1)) / 100));
}

/** The turns a stagger with no power takes, at this rank. */
export function holdTurns(turns: number, rank: number): number {
  return turns + (rank >= NO_NUMBER.hold.from ? NO_NUMBER.hold.turns : 0);
}

/** True if a skill at this rank is seasoned. */
export function isSeasoned(rank: number): boolean {
  return rank >= SEASONED_FROM;
}

/** The kind whose second effect a seasoned skill of this effect has, or null if its kind has none. */
export function seasonedKind(effect: SkillEffect): SeasonedKind | null {
  return effect.kind in SEASONED ? (effect.kind as SeasonedKind) : null;
}

/** True if a skill of this effect has no number that rank grows, so its rank table is all it gains. */
export function hasNoNumber(effect: SkillEffect): boolean {
  if (effect.kind === 'stagger') return effect.power === 0;
  return effect.kind === 'watch' || effect.kind === 'brace' || effect.kind === 'save' || effect.kind === 'knot' || effect.kind === 'door';
}

/** True once the floor that wakes growth is cleared. */
export function growthAwake(state: GameState): boolean {
  return state.highestFloor >= GROWTH_FLOOR;
}

// ----- growth by use ------------------------------------------------------------

/** One point of progress paid by use, with the rank reached if one was. */
export interface Grew {
  heroId: string;
  skillId: string;
  rank?: number;
}

/** The points of progress one skill gains by use on one climb. */
export const USE_POINTS = 1;

/**
 * Pays progress for skills used on this climb. Called once the climb has been folded into the game.
 * Only a first clear of a floor above GROWTH_FLOOR pays, so floor 6 was cleared before the climb began.
 * Each skill used at least once whose hero came home alive gains one point on that very skill, up to the cap.
 */
export function afterClimbSkills(state: GameState, outcome: ClimbOutcome): { state: GameState; grew: Grew[] } {
  if (!outcome.cleared || !outcome.firstClear || outcome.floor <= GROWTH_FLOOR) return { state, grew: [] };
  const home = new Set([...outcome.standing, ...outcome.checks.filter((k) => k.survived).map((k) => k.id)]);
  const cap = rankCap(state);
  const grew: Grew[] = [];
  const seen = new Set<string>();
  let roster = state.roster;
  for (const u of outcome.used ?? []) {
    const key = `${u.heroId}|${u.skillId}`;
    if (seen.has(key) || !home.has(u.heroId)) continue;
    seen.add(key);
    const at = roster.findIndex((h) => h.id === u.heroId);
    if (at < 0) continue;
    const paid = gainProgress(roster[at], USE_POINTS, cap, u.skillId);
    if (paid.skillId === null) continue;
    roster = roster.map((h, k) => (k === at ? paid.hero : h));
    grew.push(paid.rank !== undefined ? { heroId: u.heroId, skillId: u.skillId, rank: paid.rank } : { heroId: u.heroId, skillId: u.skillId });
  }
  if (grew.length === 0) return { state, grew };
  return { state: { ...state, roster }, grew };
}
