// Skill progress and ranks, and what the training ground's level allows. Pure functions, with no dice:
// a day at the track and growth by use both pay progress through gainProgress.

import { castById } from '../data/cast';
import { effectOf } from '../data/skills';
import { OPENS } from './opens';
import type { GameState, HeroState, SkillEffect } from './types';

/** How many can train at the track at once, with the training ground at level 1. */
export const TRACK_PLACES = 3;
/** The highest rank any skill can ever reach: the cap with the training ground at its top level. */
export const MAX_RANK = 10;
/** The rank cap where no game is at hand to read it from: the cap with the training ground at level 1. */
export const BASE_RANK_CAP = 5;

/**
 * Kinds of effect that rank gives nothing to, so they stay at rank 1 and the track never spends a day on them:
 * a longer stay, sure blows after the break, and moving before the Press.
 */
export const RANKLESS_KINDS: ReadonlySet<SkillEffect['kind']> = new Set<SkillEffect['kind']>(['endure', 'steady', 'first']);

/** Days at the track to take a skill from this rank to the next. */
export const daysToNextRank = (rank: number) => 2 * rank;

/** The training ground's top level. */
export const TRAINING_TOP = 6;

/** The training ground's level: a whole number from 1 to its top, and 1 when the save holds nothing sound. */
export function trainingLevel(state: GameState): number {
  const level = state.buildings?.training;
  return Number.isInteger(level) && level >= 1 ? Math.min(TRAINING_TOP, level) : 1;
}

/** The top rank a level of the training ground gives, once growth is awake: 5 at level 1, one more for each level. */
export function rankCapAt(level: number): number {
  return BASE_RANK_CAP - 1 + level;
}

/** The places at the track a level of the training ground gives: 3 at level 1, one more for each level. */
export function placesAt(level: number): number {
  return TRACK_PLACES - 1 + level;
}

/**
 * The highest rank any skill can reach in this game. 5 with the training ground at level 1. Until the floor that wakes
 * growth is cleared it stays at 5 whatever the level, so no rank past 5 ever acts in a fight before then.
 */
export function rankCap(state: GameState): number {
  if (state.highestFloor < OPENS.growth) return BASE_RANK_CAP;
  return rankCapAt(trainingLevel(state));
}

/** True while the floor that wakes growth is not cleared and the training ground's level would give a higher cap. */
export function rankCapHeld(state: GameState): boolean {
  return rankCap(state) < rankCapAt(trainingLevel(state));
}

/** How many places the track has in this game. 3 with the training ground at level 1. */
export function trackPlaces(state: GameState): number {
  return placesAt(trainingLevel(state));
}

/**
 * The highest rank a skill can reach under this cap. A skill the fight uses trains to the cap, whether or not it has
 * a number to grow: a skill with none grows by the small table in skillGrowth.ts. A skill the fight does not use stays at 1.
 */
export function topRank(skillId: string, cap: number = BASE_RANK_CAP): number {
  const effect = effectOf(skillId);
  if (!effect || RANKLESS_KINDS.has(effect.kind)) return 1;
  return Math.max(1, Math.min(cap, MAX_RANK));
}

/** Can this skill of this hero take progress now? A shown skill of the hero's own that is not passive and is under its top rank. */
export function canTrain(hero: HeroState, skillId: string, cap: number = BASE_RANK_CAP): boolean {
  const skill = (castById(hero.id)?.skills ?? []).find((s) => s.id === skillId);
  if (!skill || skill.kind === 'passive') return false;
  const rank = hero.skillRanks[skillId] ?? 0;
  return rank >= 1 && rank < topRank(skillId, cap);
}

/** The skill a day at the track would work on: the lowest ranked shown active skill that is still under its top rank. */
export function trainingTarget(hero: HeroState, cap: number = BASE_RANK_CAP): string | null {
  const shown = (castById(hero.id)?.skills ?? []).filter((s) => canTrain(hero, s.id, cap));
  if (shown.length === 0) return null;
  // The sort is stable, so the cast's own order breaks a tie.
  return [...shown].sort((a, b) => hero.skillRanks[a.id] - hero.skillRanks[b.id])[0].id;
}

/** What a payment of progress did: the hero after it, the skill it went to (null if none), and the new rank if one was reached. */
export interface Progressed {
  hero: HeroState;
  skillId: string | null;
  rank?: number;
}

/**
 * Gives n points of progress to one skill, with rank ups exactly as a day at the track does them, never past the cap.
 * With no skill named it is the skill the hero would train next. A named skill that cannot take progress gets nothing.
 * At the top rank the progress is set back to 0. No dice. This is the one place where progress turns into rank.
 */
export function gainProgress(hero: HeroState, n: number, cap: number, skillId?: string): Progressed {
  const target = skillId === undefined ? trainingTarget(hero, cap) : canTrain(hero, skillId, cap) ? skillId : null;
  if (!target) return { hero, skillId: null };
  const top = topRank(target, cap);
  const from = hero.skillRanks[target];
  let rank = from;
  let progress = (hero.skillProgress[target] ?? 0) + n;
  while (rank < top && progress >= daysToNextRank(rank)) {
    progress -= daysToNextRank(rank);
    rank += 1;
  }
  if (rank >= top) progress = 0;
  const grown: HeroState = { ...hero, skillRanks: { ...hero.skillRanks, [target]: rank }, skillProgress: { ...hero.skillProgress, [target]: progress } };
  return rank > from ? { hero: grown, skillId: target, rank } : { hero: grown, skillId: target };
}
