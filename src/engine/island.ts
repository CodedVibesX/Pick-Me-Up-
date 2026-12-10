// The island between climbs: the turn of a day, rest and idleness, training, the cook's meal, and the hall report.
// Pure functions. Every roll goes through the dice in the save.

import { castById } from '../data/cast';
import { effectOf, joinedLate } from '../data/skills';
import { LOW_MOOD, isFit } from './bonds';
import { buildingsOnDay } from './buildings';
import type { DayCause, DayTurn } from './dayHook';
import { giftsOnDay } from './gifts';
import { noStrain } from './hallmarks';
import { daysToNextRank, gainProgress, MAX_RANK, rankCap, topRank, trainingTarget } from './progress';
import { requestsOnDay } from './requests';
import { nextFloat } from './rng';
import { runOnDay } from './stoneRun';
import { temperOnDay } from './tempering';
import type { DayReport, GameState, Grievance, HeroState, ReportLine, RngState } from './types';

// The rank rules live in progress.ts. They are named here too, where the screens and tests have always found them.
export { daysToNextRank, MAX_RANK, topRank, trainingTarget };

/** Mood a day of rest gives back. Trainees sleep worse. */
export const REST_CLIMBER = 8;
export const REST_TRAINEE = 4;
/** Mood a named hero loses on a day with no job and no climb. */
export const IDLE_COST = 2;
/** Mood a trainee with a trained skill loses each day they are left a trainee. */
export const LEFT_DOWN_COST = 2;
/** Mood each named climber in the party gains from the cook's meal. */
export const MEAL_MOOD = 5;
/** The chance that a pushed day at the track ends in a strain, and what a strain costs. */
export const STRAIN_CHANCE = 0.1;
export const STRAIN_COST = 5;
/** How many unread hall reports are kept. */
export const UNREAD_CAP = 5;

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/**
 * A hero's native skills that work in a fight and that the Master has not seen yet. The five that joined the fight
 * later are held from arrival and never wait here.
 */
export function hiddenSkills(hero: HeroState): string[] {
  return (castById(hero.id)?.skills ?? []).filter((s) => !(s.id in hero.skillRanks) && effectOf(s.id) && !joinedLate(s.id)).map((s) => s.id);
}

/** One day at the track for one hero. */
function trainDay(state: GameState, hero: HeroState, rng: RngState, day: number): [HeroState, RngState, ReportLine[]] {
  // A skill nobody has seen shows itself first. That is the whole day.
  const hidden = hiddenSkills(hero)[0];
  if (hidden) return [{ ...hero, skillRanks: { ...hero.skillRanks, [hidden]: 1 } }, rng, [{ kind: 'shown', id: hero.id, skillId: hidden }]];

  const cap = rankCap(state);
  const target = trainingTarget(hero, cap);
  if (!target) return [hero, rng, []];

  let r = rng;
  if (hero.push) {
    let roll: number;
    // The die is drawn whether or not this hero can strain, so the dice move as they always have.
    [roll, r] = nextFloat(r);
    if (roll < STRAIN_CHANCE && !noStrain(state, hero)) {
      const strained: HeroState = { ...hero, hurt: true, morale: clamp(hero.morale - STRAIN_COST), memory: [...hero.memory, `Pushed too hard at the track. Day ${day}.`].slice(-40) };
      return [strained, r, [{ kind: 'strained', id: hero.id }]];
    }
  }

  const from = hero.skillRanks[target];
  const paid = gainProgress(hero, hero.push ? 2 : 1, cap);
  const rank = paid.hero.skillRanks[target];
  const lines: ReportLine[] = [];
  for (let reached = from + 1; reached <= rank; reached++) lines.push({ kind: 'rankUp', id: hero.id, skillId: target, rank: reached });
  if (lines.length === 0) lines.push({ kind: 'trained', id: hero.id, skillId: target, progress: paid.hero.skillProgress[target], need: daysToNextRank(rank) });
  return [paid.hero, r, lines];
}

/** What the lowest hero minds most: a death first, then being left idle, and failing those, the beds. */
function grievanceOf(state: GameState, hero: HeroState, wasIdle: boolean): { about: Grievance; other?: string } {
  const grief = hero.refusing.find((r) => r.why === 'grief');
  if (grief) return { about: 'death', other: grief.over };
  // Someone who has just come back from a climb that lost a person minds that.
  const last = state.lastResult;
  if (last && last.party.some((p) => p.id === hero.id)) {
    const lost = last.outcome.checks.filter((k) => !k.survived).map((k) => last.party.find((p) => p.id === k.id)?.name);
    if (lost[0]) return { about: 'death', other: lost[0] };
  }
  return { about: wasIdle ? 'idle' : 'beds' };
}

/** The day turn hooks of each system, in the order they run. */
const DAY_HOOKS: ((state: GameState, prior: GameState, cause: DayCause) => DayTurn)[] = [temperOnDay, runOnDay, giftsOnDay, requestsOnDay, buildingsOnDay];

/**
 * A day turns. `prior` is the game as it stood before the action that turned it:
 * only refusals and hurts that were already there are spent, never ones made in the same breath.
 */
export function passDay(state: GameState, cause: DayCause, prior: GameState): GameState {
  const before = new Map(prior.roster.map((h) => [h.id, h]));
  // The island day that this turn begins.
  const day = state.day + 1;
  let rng = state.rng;
  const rested: string[] = [];
  const idle: string[] = [];
  const leftDown: string[] = [];
  const mended: string[] = [];
  const lifted: string[] = [];
  const track: ReportLine[] = [];

  let roster = state.roster.map((hero) => {
    let h = hero;
    const was = before.get(h.id);
    // A grief they were already holding is spent by the day. One made in this same breath is kept.
    // A grief that took on a second name in the same breath is still that grief: a name adds no time.
    if (was?.refusing.some((r) => r.why === 'grief')) h = { ...h, refusing: h.refusing.filter((r) => r.why !== 'grief') };
    // A strain mends with the day. That day was lost to it. A hurt that lasts longer mends with the day it is over.
    const wasHurt = !!was?.hurt;
    if (wasHurt && day >= (h.hurtUntil ?? 0)) {
      h = { ...h, hurt: false, hurtUntil: 0 };
      if (h.named) mended.push(h.id);
    }
    if (!h.named) return h.climbed ? { ...h, climbed: false } : h;

    let morale = h.morale;
    if (!h.climbed && !wasHurt) {
      if (h.job === 'rest') {
        morale += h.climber ? REST_CLIMBER : REST_TRAINEE;
        rested.push(h.id);
      } else if (h.job === 'none') {
        morale -= IDLE_COST;
        idle.push(h.id);
      } else if (h.job === 'training') {
        let lines: ReportLine[];
        [h, rng, lines] = trainDay(state, { ...h, morale }, rng, state.day);
        morale = h.morale;
        track.push(...lines);
      }
    }
    // A trainee who has been trained and is still a trainee feels it, whatever else they do.
    if (!h.climber && Object.values(h.skillRanks).some((rank) => rank >= 2)) {
      morale -= LEFT_DOWN_COST;
      leftDown.push(h.id);
    }
    // Day turns in a row out: one more for a hero who climbed since the last turn, and back to 0 for one who did not.
    return { ...h, morale: clamp(morale), climbed: false, daysOut: h.climbed ? (h.daysOut ?? 0) + 1 : 0 };
  });

  // Time alone must be able to open a save where nobody can lead. If nobody named could lead before this day,
  // and nobody could after it either, those who are worn down find a little heart: their mood comes up to the line.
  // A strain or a grief made by this very day stands, and Stress is never mended this way.
  if (cause === 'away') {
    const named = roster.filter((h) => h.named);
    const stuckBefore = !prior.roster.some((h) => h.named && isFit(h));
    // A grief cannot stand here: on a day that turns by return, every grief was held before it and has just been spent.
    const able = (h: HeroState) => !h.hurt && h.fracture < 5 && h.morale >= LOW_MOOD;
    if (stuckBefore && named.length > 0 && !named.some(able)) {
      for (const h of named) if (h.morale < LOW_MOOD) lifted.push(h.id);
      roster = roster.map((h) => (h.named && h.morale < LOW_MOOD ? { ...h, morale: LOW_MOOD } : h));
    }
  }

  // Low mood follows the mood. Once the day has turned, anyone under the line will not go up, and anyone at it or over it will.
  roster = roster.map((h) => {
    if (!h.named) return h;
    const low = h.morale < LOW_MOOD;
    if (low === h.refusing.some((r) => r.why === 'low')) return h;
    return { ...h, refusing: low ? [...h.refusing, { why: 'low' as const }] : h.refusing.filter((r) => r.why !== 'low') };
  });

  const meal = roster.some((h) => h.job === 'cook');

  // Each system's own day turn, in a fixed order, each given the game so far. A hook never draws from the dice.
  let turned: GameState = { ...state, rng, roster, meal, day };
  const hooked: ReportLine[] = [];
  for (const hook of DAY_HOOKS) {
    const out = hook(turned, prior, cause);
    turned = out.state;
    hooked.push(...out.lines);
  }
  roster = turned.roster;

  const lines: ReportLine[] = [];
  if (cause === 'clear') {
    const opens: [number, 'track' | 'binding' | 'dining'][] = [[2, 'track'], [3, 'binding'], [4, 'dining']];
    for (const [floor, place] of opens) if (prior.highestFloor < floor && state.highestFloor >= floor) lines.push({ kind: 'opened', place });
  }
  lines.push(...track);
  if (mended.length) lines.push({ kind: 'mended', ids: mended });
  if (lifted.length) lines.push({ kind: 'lifted', ids: lifted });
  if (rested.length) lines.push({ kind: 'rested', ids: rested });
  if (idle.length) lines.push({ kind: 'idle', ids: idle });
  if (leftDown.length) lines.push({ kind: 'leftDown', ids: leftDown });
  if (turned.meal) lines.push({ kind: 'meal' });
  const refusing = roster.filter((h) => h.named && h.refusing.length > 0).map((h) => h.id);
  if (refusing.length) lines.push({ kind: 'refusing', ids: refusing });
  lines.push(...hooked);

  const named = roster.filter((h) => h.named);
  const lowest = named.length ? named.reduce((a, b) => (b.morale < a.morale ? b : a)) : null;
  const complaint = lowest ? { id: lowest.id, ...grievanceOf(state, lowest, idle.includes(lowest.id)) } : null;

  const report: DayReport = { day, cause, lines, complaint };
  return { ...turned, reports: [...turned.reports, report].slice(-UNREAD_CAP) };
}
