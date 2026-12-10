// Buildings the Master can raise or buy, and what they do: the training ground's levels, the second ring,
// catalysts from the measurers' hall or the Guild, and mending a hurt hero at the recovery house.
// Nothing here changes a fight, nothing buys a life, and nothing draws from the game's dice: the one chance here,
// a catalyst press, is a lot fixed by the salt and the count of presses the save holds.

import type { DayCause, DayTurn } from './dayHook';
import { lot } from './lots';
import { OPENS } from './opens';
import { TRAINING_TOP, placesAt, rankCapAt } from './progress';
import type { Action, GameState, HeroState } from './types';

/** Every price and number of the buildings, in one place for the tuner. */
export const BUILDING_RULES = {
  /** The floor that opens the training ground. The same floor opens the track. */
  trainingFloor: OPENS.track,
  /** The training ground's top level. */
  trainingCap: TRAINING_TOP,
  /** The highest level any building may reach before the second ring is bought. */
  capBeforeRing: 3,
  /** The price of each level of the training ground, by the level it raises to. */
  trainingPrices: {
    2: { cost: 1500, currency: 'grit' },
    3: { cost: 3000, currency: 'grit' },
    4: { cost: 5000, currency: 'grit' },
    5: { cost: 8000, currency: 'grit' },
    6: { cost: 200, currency: 'keystones' },
  } as Record<number, { cost: number; currency: 'grit' | 'keystones' }>,
  /** The floor that puts the second ring on offer, its price, the tier it sets, and the beds it adds. */
  ringFloor: OPENS.ring,
  ringGrit: 12000,
  ringTier: 2,
  ringBeds: 12,
  /** The floor from which the Guild sells a sure catalyst, and its price in Keystones. */
  sureFloor: OPENS.sure,
  sureKeystones: 60,
  /** The floor from which the measurers' hall presses catalysts for Grit, and the price of one press. */
  pressFloor: OPENS.press,
  catalystGrit: 1000,
  /** The floor that opens the recovery house, and the price of one mend. */
  recoveryFloor: OPENS.recovery,
  mendGrit: 400,
};

/** The chance that one press at the measurers' hall makes a catalyst. Shown before the press. */
export const CATALYST_ODDS = 0.8;

/** Why something cannot be bought now. 'shut': not open yet. 'ring': needs the second ring. 'purse': not enough. */
export type BuyWhy = 'shut' | 'ring' | 'purse' | 'top' | 'owned' | 'noCaster' | 'notHurt' | 'spent' | 'gone';

/** The next level of the training ground, and whether it can be bought now. */
export interface TrainingOffer {
  /** The level it raises to. */
  level: number;
  cost: number;
  currency: 'grit' | 'keystones';
  /** The top skill rank and the places at the track that the new level gives. */
  rankCap: number;
  places: number;
  /** Null when it can be bought now. */
  why: BuyWhy | null;
}

/** The training ground's level, held from 1 to its top. */
function trainingAt(state: GameState): number {
  const level = state.buildings?.training;
  return Number.isInteger(level) && level >= 1 ? Math.min(BUILDING_RULES.trainingCap, level) : 1;
}

/** True once the second ring is bought. */
export function hasRing(state: GameState): boolean {
  return state.tier >= BUILDING_RULES.ringTier;
}

/** The highest level a building may reach in this game: its own top, held to 3 until the second ring stands. */
export function levelCap(state: GameState, top: number): number {
  return hasRing(state) ? top : Math.min(top, BUILDING_RULES.capBeforeRing);
}

/** The next level of the training ground, or null at the top. */
export function trainingOffer(state: GameState): TrainingOffer | null {
  const level = trainingAt(state) + 1;
  if (level > BUILDING_RULES.trainingCap) return null;
  const price = BUILDING_RULES.trainingPrices[level];
  const offer = { level, cost: price.cost, currency: price.currency, rankCap: rankCapAt(level), places: placesAt(level) };
  let why: BuyWhy | null = null;
  if (state.highestFloor < BUILDING_RULES.trainingFloor) why = 'shut';
  else if (level > levelCap(state, BUILDING_RULES.trainingCap)) why = 'ring';
  else if (state[price.currency] < price.cost) why = 'purse';
  return { ...offer, why };
}

/** The second ring: its price, and whether it can be bought now. */
export function ringOffer(state: GameState): { cost: number; why: BuyWhy | null } {
  const cost = BUILDING_RULES.ringGrit;
  if (hasRing(state)) return { cost, why: 'owned' };
  if (state.highestFloor < BUILDING_RULES.ringFloor) return { cost, why: 'shut' };
  return { cost, why: state.grit < cost ? 'purse' : null };
}

/** True while a named measurer lives on the island: the measurers' hall is open. */
export function hallOpen(state: GameState): boolean {
  return state.roster.some((h) => h.named && h.role === 'caster');
}

/**
 * A press at the measurers' hall: its price in Grit, its odds, and whether it can be pressed now. It needs a living
 * measurer, and its floor cleared, so a new game cannot spend its Grit on a catalyst it cannot use yet.
 */
export function catalystOffer(state: GameState): { cost: number; odds: number; why: BuyWhy | null } {
  const cost = BUILDING_RULES.catalystGrit;
  if (!hallOpen(state)) return { cost, odds: CATALYST_ODDS, why: 'noCaster' };
  if (state.highestFloor < BUILDING_RULES.pressFloor) return { cost, odds: CATALYST_ODDS, why: 'shut' };
  return { cost, odds: CATALYST_ODDS, why: state.grit < cost ? 'purse' : null };
}

/** A sure catalyst from the Guild: its price, and whether it can be bought now. It needs no measurer. */
export function sureCatalystOffer(state: GameState): { cost: number; currency: 'keystones'; can: boolean; why: BuyWhy | null } {
  const cost = BUILDING_RULES.sureKeystones;
  const why: BuyWhy | null = state.highestFloor < BUILDING_RULES.sureFloor ? 'shut' : state.keystones < cost ? 'purse' : null;
  return { cost, currency: 'keystones', can: why === null, why };
}

/** True once the recovery house is open. */
export function recoveryOpen(state: GameState): boolean {
  return state.highestFloor >= BUILDING_RULES.recoveryFloor;
}

/** A mend for this hero: its price, and whether it can be done now. */
export function mendOffer(state: GameState, id: string): { cost: number; why: BuyWhy | null } {
  const cost = BUILDING_RULES.mendGrit;
  const hero = state.roster.find((h) => h.id === id);
  if (!hero) return { cost, why: 'gone' };
  if (!recoveryOpen(state)) return { cost, why: 'shut' };
  if (!hero.hurt) return { cost, why: 'notHurt' };
  if (state.mendDay === state.day) return { cost, why: 'spent' };
  return { cost, why: state.grit < cost ? 'purse' : null };
}

/**
 * Day turns until a hurt hero may go up again: 1 for a hurt that mends at the next day turn,
 * more for a hurt from a run that lasts longer. 0 for someone who is not hurt.
 */
export function outFor(state: GameState, hero: HeroState): number {
  if (!hero.hurt) return 0;
  return Math.max(1, (hero.hurtUntil ?? 0) - state.day);
}

/** Did this press at the measurers' hall work? Fixed by the salt and the count of presses before it. */
export function pressWorks(state: GameState, pressesBefore: number): boolean {
  return lot(state.salt, 'catalyst', pressesBefore) < CATALYST_ODDS;
}

/** Handles the actions 'upgradeBuilding', 'buyRing', 'makeCatalyst' and 'mend'. A refusal gives the same state back. */
export function buildingAct(state: GameState, action: Action): GameState {
  if (state.phase !== 'hall') return state;
  switch (action.type) {
    case 'upgradeBuilding': {
      if (action.building !== 'training') return state;
      const offer = trainingOffer(state);
      if (!offer || offer.why) return state;
      return { ...state, [offer.currency]: state[offer.currency] - offer.cost, buildings: { ...state.buildings, training: offer.level } };
    }
    case 'buyRing': {
      const offer = ringOffer(state);
      if (offer.why) return state;
      return { ...state, grit: state.grit - offer.cost, tier: BUILDING_RULES.ringTier };
    }
    case 'makeCatalyst': {
      if (action.sure) {
        const offer = sureCatalystOffer(state);
        if (!offer.can) return state;
        return { ...state, keystones: state.keystones - offer.cost, catalysts: state.catalysts + 1 };
      }
      const offer = catalystOffer(state);
      if (offer.why) return state;
      const works = pressWorks(state, state.presses);
      return { ...state, grit: state.grit - offer.cost, presses: state.presses + 1, catalysts: state.catalysts + (works ? 1 : 0) };
    }
    case 'mend': {
      if (mendOffer(state, action.id).why) return state;
      // A mend takes away the hurt and nothing else: not mood, not Stress, not grief, not a refusal.
      const roster = state.roster.map((h) => (h.id === action.id ? { ...h, hurt: false, hurtUntil: 0 } : h));
      return { ...state, grit: state.grit - BUILDING_RULES.mendGrit, mendDay: state.day, roster };
    }
    default:
      return state;
  }
}

/** The top level of each building that has levels. The others only need to be a whole number of 1 or more. */
const TOPS: Record<string, number> = { training: BUILDING_RULES.trainingCap, dormitory: 15 };

/**
 * A loaded game with every building level a whole number from 1 to its top, the training ground at 3 at most
 * while the second ring is not bought, and the tier 1 or 2. Buildings that are not a list of levels at all are
 * left for the save check to find. A second load gives the same game.
 */
export function repairBuildings(game: GameState): GameState {
  // A tier that is not a count at all is left for the save check to find, as it always was.
  const t = game.tier;
  const tier = typeof t === 'number' && Number.isFinite(t) && t >= 0 ? Math.min(BUILDING_RULES.ringTier, Math.max(1, Math.floor(t))) : t;
  let out = tier === game.tier ? game : { ...game, tier };
  const b = out.buildings;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return out;
  let changed = false;
  const buildings: Record<string, number> = {};
  for (const [name, level] of Object.entries(b)) {
    let sound = Number.isInteger(level) && level >= 1 ? level : Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
    if (TOPS[name] !== undefined) sound = Math.min(sound, name === 'training' ? levelCap(out, TOPS[name]) : TOPS[name]);
    if (sound !== level) changed = true;
    buildings[name] = sound;
  }
  if (changed) out = { ...out, buildings };
  return out;
}

/** When a clear opens the recovery house or puts the second ring on offer, the hall report says so once. */
export function buildingsOnDay(state: GameState, prior: GameState, cause: DayCause): DayTurn {
  if (cause !== 'clear') return { state, lines: [] };
  const past = (floor: number) => prior.highestFloor < floor && state.highestFloor >= floor;
  const lines: DayTurn['lines'] = [];
  if (past(BUILDING_RULES.recoveryFloor)) lines.push({ kind: 'opens', what: 'recovery' });
  if (past(BUILDING_RULES.ringFloor)) lines.push({ kind: 'opens', what: 'ring' });
  return { state, lines };
}

/** Beds the buildings add to the one pool: 12 once the second ring stands. */
export function bedsBonus(state: GameState): number {
  return hasRing(state) ? BUILDING_RULES.ringBeds : 0;
}
