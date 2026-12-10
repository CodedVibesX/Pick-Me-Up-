// The Call. Two banners, real rates, a finite cast, and beds.
// Numbers here come from the owner's brief. Change them only with the owner's word.

import { CAST, castById } from '../data/cast';
import { playOf } from '../data/skills';
import { bedsBonus } from './buildings';
import { blankHero } from './hero';
import { nextFloat, nextPick } from './rng';
import type { Banner, GameState, HeroDef, HeroState, RngState, SummonResult } from './types';

export const RATES: Record<Banner, { star: number; percent: number }[]> = {
  standard: [
    { star: 3, percent: 90 },
    { star: 4, percent: 10 },
  ],
  premium: [
    { star: 3, percent: 70 },
    { star: 4, percent: 25 },
    { star: 5, percent: 5 },
  ],
};

export const COST: Record<Banner, { one: number; ten: number; currency: 'grit' | 'keystones' }> = {
  standard: { one: 1000, ten: 9000, currency: 'grit' },
  premium: { one: 160, ten: 1440, currency: 'keystones' },
};

/** The premium pull with this number, counted since the last five star, is always a five star. */
export const PITY_AT = 80;

/** Beds by dormitory level: 8, then 4 more per level through level 4, then 8 more per level. */
export function bedsAt(dormLevel: number): number {
  let beds = 8;
  for (let level = 2; level <= dormLevel; level++) beds += level <= 4 ? 4 : 8;
  return beds;
}

/** The highest level a dormitory can reach. */
export const DORM_CAP = 15;

export interface DormUpgrade {
  level: number;
  beds: number;
  cost: number;
  currency: 'grit' | 'keystones';
}

/** The next dormitory level and its price, or null at the cap. Grit pays through level 5 and Keystones after that. */
export function dormUpgrade(state: GameState): DormUpgrade | null {
  const level = state.dormLevel + 1;
  if (level > DORM_CAP) return null;
  return level <= 5 ? { level, beds: bedsAt(level), cost: 500 * level, currency: 'grit' } : { level, beds: bedsAt(level), cost: 10 * level, currency: 'keystones' };
}

/** Every bed in the one pool: the dormitory's, and any that other buildings add. */
function allBeds(state: GameState): number {
  return bedsAt(state.dormLevel) + bedsBonus(state);
}

export function bedsFree(state: GameState): number {
  return allBeds(state) - state.roster.length;
}

/** Climbers get a real bunk. There is one for every two beds. Spare hands never take one. */
export function climberBunks(state: GameState): { total: number; used: number } {
  return { total: Math.floor(allBeds(state) / 2), used: state.roster.filter((h) => h.named && h.climber).length };
}

/** A new arrival keeps the climber rank only while a climber bunk is free. */
function housed(state: GameState, hero: HeroState): HeroState {
  const bunks = climberBunks(state);
  return hero.climber && bunks.used >= bunks.total ? { ...hero, climber: false } : hero;
}

/**
 * Named heroes who can still be called: never owned before, so never dead either.
 * A retired hero stays in the cast so old saves still load, but is never called again.
 */
export function poolLeft(state: GameState, star?: number): HeroDef[] {
  return CAST.filter((h) => !h.retired && !state.everOwned.includes(h.id) && (star === undefined || h.star === star));
}

/** Given names for spare hands. Exported so the roster checks can keep a named hero from sharing one. */
export const SPARE_GIVEN = ['Odo', 'Bryn', 'Calla', 'Dunn', 'Effie', 'Garrick', 'Hale', 'Ilsa', 'Jory', 'Kerr', 'Lowen', 'Maud', 'Nell', 'Perrin', 'Quill', 'Reeve', 'Sorley', 'Tam', 'Una', 'Wick', 'Yarrow', 'Zell'];
const SPARE_TRADE = ['carter', 'thatcher', 'reed cutter', 'washer', 'tinker', 'drover', 'net mender', 'potter', 'ditcher', 'stable hand', 'candle maker', 'gleaner'];

/**
 * The one rule for a skill that starts unseen: the hero was born at three stars or under, and the skill's own data
 * has a first use line. Every other skill starts shown at rank 1. Everything that gives a hero skills calls this.
 */
export function startsUnseen(birthStar: number, skillId: string): boolean {
  return birthStar <= 3 && playOf(skillId)?.first !== undefined;
}

/** The skills a hero born at this star holds from the start, each at rank 1. A skill that starts unseen is left out. */
export function startingRanks(skills: { id: string }[], birthStar: number): Record<string, number> {
  return Object.fromEntries(skills.filter((s) => !startsUnseen(birthStar, s.id)).map((s) => [s.id, 1]));
}

function freshHero(def: HeroDef): HeroState {
  return {
    ...blankHero({ id: def.id, name: def.name, named: true, star: def.star, role: def.role }),
    // Three star people arrive as trainees. The Master decides who climbs. A four or five star climbs while a bunk is free.
    climber: def.star >= 4,
    skillRanks: startingRanks(def.skills, def.star),
  };
}

function spareHand(index: number, rng: RngState): [HeroState, RngState] {
  const [given, r1] = nextPick(rng, SPARE_GIVEN);
  const [trade, r2] = nextPick(r1, SPARE_TRADE);
  const [roleRoll, r3] = nextFloat(r2);
  const role = roleRoll < 0.5 ? 'front' : 'back';
  return [
    { ...blankHero({ id: 'spare-' + String(index).padStart(4, '0'), name: given + ' the ' + trade, named: false, star: 1, role }), morale: 50 },
    r3,
  ];
}

function rollStar(banner: Banner, rng: RngState): [number, RngState] {
  const [f, next] = nextFloat(rng);
  let edge = 0;
  for (const row of RATES[banner]) {
    edge += row.percent / 100;
    if (f < edge) return [row.star, next];
  }
  return [RATES[banner][RATES[banner].length - 1].star, next];
}

/** One pull. Assumes the caller has checked beds and money. */
export function pullOnce(state: GameState, banner: Banner): { state: GameState; result: SummonResult } {
  let rng = state.rng;
  let rolled: number;
  [rolled, rng] = rollStar(banner, rng);

  // The guarantee counts premium pulls since the last five star, and only while a five star is left to give.
  let pity = state.pity;
  let pityFired = false;
  if (banner === 'premium') {
    if (poolLeft(state, 5).length === 0) {
      pity = 0;
    } else {
      pity += 1;
      if (pity >= PITY_AT && rolled !== 5) {
        rolled = 5;
        pityFired = true;
      }
    }
  }

  // Nobody left at this rarity: fall to the next lower one, down to the spare hands.
  let star = rolled;
  while (star >= 1 && poolLeft(state, star).length === 0) star -= 1;

  let hero: HeroState;
  let everOwned = state.everOwned;
  let fillerCount = state.fillerCount;
  if (star >= 1) {
    let def: HeroDef;
    [def, rng] = nextPick(rng, poolLeft(state, star));
    hero = housed(state, freshHero(def));
    everOwned = [...everOwned, def.id];
  } else {
    fillerCount += 1;
    [hero, rng] = spareHand(fillerCount, rng);
    star = 1;
  }
  if (star === 5) pity = 0;

  const result: SummonResult = {
    banner,
    heroId: hero.id,
    name: hero.name,
    named: hero.named,
    rolledStar: rolled,
    star,
    fellThrough: star !== rolled || !hero.named,
    pityFired,
  };
  return { state: { ...state, rng, pity, everOwned, fillerCount, roster: [...state.roster, hero] }, result };
}

export type PullRefusal = 'no beds' | 'not enough grit' | 'not enough keystones';

export function canPull(state: GameState, banner: Banner, count: 1 | 10, free = false): PullRefusal | null {
  if (bedsFree(state) < count) return 'no beds';
  if (free) return null;
  const cost = COST[banner];
  const price = count === 10 ? cost.ten : cost.one;
  if (state[cost.currency] < price) return cost.currency === 'grit' ? 'not enough grit' : 'not enough keystones';
  return null;
}

/** One pull or ten. A refused pull changes nothing and spends nothing. Ten pulls resolve one at a time. */
export function pull(state: GameState, banner: Banner, count: 1 | 10, free = false): GameState {
  if (canPull(state, banner, count, free)) return state;
  const cost = COST[banner];
  let next: GameState = free ? state : { ...state, [cost.currency]: state[cost.currency] - (count === 10 ? cost.ten : cost.one) };
  const results: SummonResult[] = [];
  for (let i = 0; i < count; i++) {
    const step = pullOnce(next, banner);
    next = step.state;
    results.push(step.result);
  }
  return { ...next, lastSummon: results };
}

/** Builds a named hero straight from the cast, for the tutorial pick. */
export function grantNamed(state: GameState, id: string): GameState {
  const def = castById(id);
  if (!def || state.everOwned.includes(id)) return state;
  return { ...state, roster: [...state.roster, housed(state, freshHero(def))], everOwned: [...state.everOwned, id] };
}
