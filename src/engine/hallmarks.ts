// Hallmarks: rare traits a hero holds. Each of the 12 written heroes has one of their own. A hero born at four or
// five holds it from the start; it is worked out from who they are and is never kept in the save. Every other
// hallmark is picked from a choice of two that a tempering offers. Nothing here acts before floor 6 is cleared.

import { HALLMARKS, type HallmarkDef } from '../data/hallmarks';
import { lot } from './lots';
import { OPENS } from './opens';
import type { Action, ClimbOutcome, GameState, HeroState } from './types';

/** The floor whose clear wakes hallmarks. */
export const HALLMARK_FLOOR = OPENS.hallmarks;

/** The lowest birth star that comes with a hallmark of one's own. */
export const OWN_FROM_BIRTH = 4;

/** How many hallmarks a tempering offers. */
export const OFFER_SIZE = 2;

/** The flag a save keeps once a hero's hallmark is known. The fight reads the same flag. */
export function shownFlag(heroId: string, id: string): string {
  return 'mark.' + heroId + '.' + id;
}

function defOf(id: string): HallmarkDef | undefined {
  return HALLMARKS.find((d) => d.id === id);
}

/** The id of the hallmark that is this hero's own, whatever their birth star. Null if they have none. */
export function ownOf(heroId: string): string | null {
  return HALLMARKS.find((d) => d.own === heroId)?.id ?? null;
}

/** The hallmark of a hero's own from birth: a named hero born at four or five. Null for anyone else. */
export function ownHallmark(hero: HeroState): string | null {
  if (!hero.named || hero.birthStar < OWN_FROM_BIRTH) return null;
  return ownOf(hero.id);
}

/** True once the floor that wakes hallmarks has been cleared. */
export function awake(state: GameState): boolean {
  return state.highestFloor >= HALLMARK_FLOOR;
}

/** Every hallmark this hero holds: their own from birth first, then those picked. Ids the table does not know are left out. */
export function heldBy(hero: HeroState): string[] {
  const own = ownHallmark(hero);
  const out = own ? [own] : [];
  for (const id of hero.hallmarks ?? []) if (!out.includes(id) && defOf(id)) out.push(id);
  return out;
}

/** The hallmark ids awake for this hero in a fight. */
export function hallmarksOf(state: GameState, hero: HeroState): string[] {
  return awake(state) ? heldBy(hero) : [];
}

/**
 * How many hallmark slots this hero has: one for their own if they were born with it, and one for each tempering.
 * Every slot can be filled: their own fills itself, and each tempering offers a choice of two for the slot it adds.
 */
export function slotsOf(hero: HeroState): number {
  const own = ownHallmark(hero) ? 1 : 0;
  const tempered = Number.isInteger(hero.star) && Number.isInteger(hero.birthStar) ? Math.max(0, hero.star - hero.birthStar) : 0;
  return own + tempered;
}

/**
 * True if the player knows this hallmark of this hero. A picked one is known at once. One of their own from birth is
 * known once it has acted, or, for one that acts outside the fight, from the moment hallmarks wake.
 */
export function isShown(state: GameState, hero: HeroState, id: string): boolean {
  if (hero.hallmarks.includes(id)) return true;
  if (state.flags.includes(shownFlag(hero.id, id))) return true;
  return awake(state) && !!defOf(id)?.outside;
}

/** True if this hallmark may be offered to this hero at all, under the rule for those anyone can have. */
function fitsAnyone(def: HallmarkDef, hero: HeroState, held: string[]): boolean {
  if (def.own || held.includes(def.id)) return false;
  return !def.roles || def.roles.includes(hero.role);
}

/**
 * The two hallmarks offered when a slot opens at this star, or none if two cannot be found. A hero born at three who
 * does not yet hold their own is always offered it, with one other. Everyone else is offered two of those anyone can
 * have that they do not hold and that fit their role. The draw is fixed by the save, so the same save offers the same two.
 */
export function drawOffer(state: GameState, hero: HeroState, star: number): string[] {
  const held = heldBy(hero);
  const pool = HALLMARKS.filter((d) => fitsAnyone(d, hero, held)).map((d) => d.id);
  const out: string[] = [];
  const own = hero.named ? ownOf(hero.id) : null;
  if (own && !held.includes(own)) out.push(own);
  for (let n = 0; out.length < OFFER_SIZE && pool.length > 0; n++) {
    const i = Math.floor(lot(state.salt, 'offer', hero.id, star, n) * pool.length);
    out.push(pool.splice(i, 1)[0]);
  }
  return out.length === OFFER_SIZE ? out : [];
}

/** Handles the action 'pickHallmark': only a hallmark in that hero's open offer, and only into a free slot. */
export function hallmarkAct(state: GameState, action: Action): GameState {
  if (action.type !== 'pickHallmark') return state;
  const hero = state.roster.find((h) => h.id === action.id);
  if (!hero || !hero.hallmarkOffer || !hero.hallmarkOffer.includes(action.hallmark)) return state;
  if (!defOf(action.hallmark) || heldBy(hero).includes(action.hallmark)) return state;
  if (heldBy(hero).length >= slotsOf(hero)) return state;
  const picked: HeroState = { ...hero, hallmarks: [...hero.hallmarks, action.hallmark], hallmarkOffer: null };
  const flag = shownFlag(hero.id, action.hallmark);
  return {
    ...state,
    roster: state.roster.map((h) => (h.id === hero.id ? picked : h)),
    flags: state.flags.includes(flag) ? state.flags : [...state.flags, flag],
  };
}

/**
 * A loaded hero with the two hallmark fields sound: picked ids the table knows, with no repeats and not the one of
 * their own from birth, no more than one for each tempering; and an offer of two different known ids while a slot
 * is free, or null.
 */
export function repairHallmarks(hero: HeroState): HeroState {
  const texts = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
  const own = ownHallmark(hero);
  const free = Math.max(0, slotsOf(hero) - (own ? 1 : 0));
  const kept: string[] = [];
  for (const id of texts(hero.hallmarks) ? hero.hallmarks : []) {
    if (kept.length >= free) break;
    if (id !== own && !kept.includes(id) && defOf(id)) kept.push(id);
  }
  const o = hero.hallmarkOffer;
  // An offer for a hero whose every slot is filled could never be picked, and would hold the tempering card open for good.
  const room = kept.length < free;
  const offer = room && texts(o) && o.length === OFFER_SIZE && o[0] !== o[1] && o.every((id) => defOf(id)) ? o : null;
  const sameList = texts(hero.hallmarks) && kept.length === hero.hallmarks.length;
  return sameList && offer === hero.hallmarkOffer ? hero : { ...hero, hallmarks: sameList ? hero.hallmarks : kept, hallmarkOffer: offer };
}

/** Notes, as flags, the hallmarks that showed themselves on this climb, so the card names each one only once. */
export function afterClimbMarks(state: GameState, outcome: ClimbOutcome): GameState {
  const add = (outcome.marks ?? []).map((m) => shownFlag(m.heroId, m.id)).filter((f, i, all) => !state.flags.includes(f) && all.indexOf(f) === i);
  return add.length ? { ...state, flags: [...state.flags, ...add] } : state;
}

/** Points off each one's chance to be hurt on a stone run, from the living heroes in this party who hold a run hallmark. */
export function runEase(state: GameState, ids: string[]): number {
  if (!awake(state)) return 0;
  let ease = 0;
  for (const id of ids) {
    const hero = state.roster.find((h) => h.id === id);
    if (!hero) continue;
    for (const m of heldBy(hero)) {
      const def = defOf(m);
      if (def?.outside === 'run') ease += def.ease ?? 0;
    }
  }
  return ease;
}

/** True if pushed training never strains this hero. */
export function noStrain(state: GameState, hero: HeroState): boolean {
  return awake(state) && heldBy(hero).some((id) => defOf(id)?.outside === 'track');
}
