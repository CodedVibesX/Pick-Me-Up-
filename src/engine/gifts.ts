// Gifts from the Guild Store, and the favour they bring. Pure functions with no dice at all: who likes what is
// fixed data, or a hash of the hero id for a hero the data does not list.

import { GIFTS, GIFT_KINDS, GIFT_MEMORY, GIFT_TIERS, LIKINGS, NEVER_LIKED, TIER_ORDER, type GiftDef, type GiftKind } from '../data/gifts';
import type { DayCause, DayTurn } from './dayHook';
import { softCost, withFavour } from './favour';
import { lot } from './lots';
import { OPENS } from './opens';
import { gainProgress, rankCap } from './progress';
import type { Action, GameState, HeroState } from './types';

/** The floor whose first clear opens the store. */
export const STORE_FLOOR = OPENS.store;
/** Mood a liked gift gives, up to 100. */
export const GIFT_MOOD = 3;
/** Mood a minded gift takes, never under the refusal line. */
export const GIFT_STING = 5;
/** Points of skill progress a liked gift gives. */
export const GIFT_PROGRESS = 1;
/** How many memory lines a hero keeps, as everywhere else. */
const MEMORY_CAP = 40;

/** How a hero takes a thing. */
export type Reaction = 'liked' | 'none' | 'minded';

/** Why a gift cannot be given, or null if it can. The screen puts these in words. */
export type GiftRefusal = 'shut' | 'thing' | 'hero' | 'refusing' | 'climbing' | 'today' | 'price';

const KIND_IDS = new Set<string>(GIFT_KINDS.map((k) => k.id));

/** Is the store open in this game? */
export const storeOpen = (state: GameState): boolean => state.highestFloor >= STORE_FLOOR;

export const giftById = (id: string): GiftDef | undefined => GIFTS.find((g) => g.id === id);

/** What a thing costs. */
export function priceOf(thing: GiftDef): { grit: number; keystones: number } {
  const t = GIFT_TIERS[thing.tier];
  return { grit: t.grit, keystones: t.keystones };
}

/** Can the game pay for this thing? */
export function canPay(state: GameState, thing: GiftDef): boolean {
  const p = priceOf(thing);
  return state.grit >= p.grit && state.keystones >= p.keystones;
}

/** The cheapest thing of a kind: the lowest tier, and the first in the list on a tie. Undefined for an unknown kind. */
export function cheapestOf(kind: string): GiftDef | undefined {
  const of = GIFTS.filter((g) => g.kind === kind);
  return [...of].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier))[0];
}

/** Two liked kinds and one minded kind for a named hero the table does not list, by a hash of the id. */
function drawnLikings(id: string): { likes: GiftKind[]; minds: GiftKind } {
  const pool = GIFT_KINDS.map((k) => k.id).filter((k) => !NEVER_LIKED.includes(k));
  const first = pool.splice(Math.floor(lot(0, 'gifts', id, 'first') * pool.length), 1)[0];
  const second = pool.splice(Math.floor(lot(0, 'gifts', id, 'second') * pool.length), 1)[0];
  const rest = GIFT_KINDS.map((k) => k.id).filter((k) => k !== first && k !== second);
  const minds = rest[Math.floor(lot(0, 'gifts', id, 'minds') * rest.length)];
  return { likes: [first, second], minds };
}

/** What a hero likes and minds. A spare hand takes no gifts and has neither. */
function likingsOf(hero: HeroState): { likes: GiftKind[]; minds: GiftKind | null } {
  if (!hero.named) return { likes: [], minds: null };
  return LIKINGS[hero.id] ?? drawnLikings(hero.id);
}

/** The kinds this hero likes. Empty for a spare hand. */
export function likedKinds(hero: HeroState): GiftKind[] {
  return [...likingsOf(hero).likes];
}

/** The kind this hero minds, or null for a spare hand. */
export function mindedKind(hero: HeroState): GiftKind | null {
  return likingsOf(hero).minds;
}

/** How this hero takes a thing, given by its id or by its kind. */
export function reactionOf(hero: HeroState, thing: string): Reaction {
  const kind = giftById(thing)?.kind ?? thing;
  const l = likingsOf(hero);
  if ((l.likes as string[]).includes(kind)) return 'liked';
  if (l.minds === kind) return 'minded';
  return 'none';
}

/** How this hero is known to take a kind: the reaction once the kind has been tried, else null. */
export function knownReaction(hero: HeroState, kind: string): Reaction | null {
  return hero.giftsKnown.includes(kind) ? reactionOf(hero, kind) : null;
}

/** A living named hero on the roster, or undefined. */
const namedHero = (state: GameState, id: string): HeroState | undefined => state.roster.find((h) => h.id === id && h.named);

/** Is this hero out on a climb under way? */
const outClimbing = (state: GameState, id: string): boolean => !!state.climb && state.climb.setup.slots.includes(id);

/** Why this gift cannot be given today, or null if it can. */
export function giftRefusal(state: GameState, heroId: string, thingId: string): GiftRefusal | null {
  if (!storeOpen(state)) return 'shut';
  const thing = giftById(thingId);
  if (!thing) return 'thing';
  const hero = namedHero(state, heroId);
  if (!hero) return 'hero';
  if (hero.refusing.length > 0) return 'refusing';
  if (outClimbing(state, heroId)) return 'climbing';
  if (hero.giftDay === state.day) return 'today';
  if (!canPay(state, thing)) return 'price';
  return null;
}

/** The hero's memory line for a gift, or null when the gift left nothing to remember. */
function memoryLine(reaction: Reaction, thing: GiftDef): string | null {
  if (reaction === 'none') return null;
  const named = thing.name[0].toLowerCase() + thing.name.slice(1);
  return GIFT_MEMORY[reaction].replace('{thing}', named);
}

/** One hero takes one thing: the kind becomes known, and a liked or minded thing does what it does. */
function takeThing(state: GameState, hero: HeroState, thing: GiftDef): HeroState {
  const reaction = reactionOf(hero, thing.id);
  let h: HeroState = hero.giftsKnown.includes(thing.kind) ? hero : { ...hero, giftsKnown: [...hero.giftsKnown, thing.kind] };
  if (reaction === 'liked') {
    h = gainProgress(h, GIFT_PROGRESS, rankCap(state)).hero;
    h = withFavour({ ...h, morale: Math.min(100, h.morale + GIFT_MOOD) }, GIFT_TIERS[thing.tier].favour);
  } else if (reaction === 'minded') {
    h = softCost(h, GIFT_STING);
  }
  const line = memoryLine(reaction, thing);
  return line ? { ...h, memory: [...h.memory, line].slice(-MEMORY_CAP) } : h;
}

/** Takes the price of a thing, and puts the hero who took it back on the roster. */
function paidAndGiven(state: GameState, thing: GiftDef, given: HeroState): GameState {
  const p = priceOf(thing);
  return { ...state, grit: state.grit - p.grit, keystones: state.keystones - p.keystones, roster: state.roster.map((h) => (h.id === given.id ? given : h)) };
}

/** Handles the action 'giveGift'. One gift a hero an island day. */
export function giftsAct(state: GameState, action: Action): GameState {
  if (action.type !== 'giveGift') return state;
  if (giftRefusal(state, action.id, action.thing)) return state;
  const thing = giftById(action.thing)!;
  const hero = namedHero(state, action.id)!;
  return paidAndGiven(state, thing, { ...takeThing(state, hero, thing), giftDay: state.day });
}

/**
 * Buys the cheapest thing of a kind and gives it to a hero, as a gift does, but without the one a day limit and
 * without touching the day of the last gift. Gives the new game, or null if the price cannot be paid, the kind is
 * unknown, or the hero is not a living named hero.
 */
export function giveThing(state: GameState, heroId: string, kind: string): GameState | null {
  const thing = cheapestOf(kind);
  const hero = namedHero(state, heroId);
  if (!thing || !hero || !canPay(state, thing)) return null;
  return paidAndGiven(state, thing, takeThing(state, hero, thing));
}

/** A loaded hero with the gift fields in their shape: favour and the day whole and 0 or more, the kinds known ones, once each. */
export function repairGifts(hero: HeroState): HeroState {
  const whole = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
  const favour = whole(hero.favour);
  const giftDay = whole(hero.giftDay);
  const list = Array.isArray(hero.giftsKnown) ? (hero.giftsKnown as unknown[]) : [];
  const sound = list.filter((x, i): x is string => typeof x === 'string' && KIND_IDS.has(x) && list.indexOf(x) === i);
  const giftsKnown = Array.isArray(hero.giftsKnown) && sound.length === hero.giftsKnown.length ? hero.giftsKnown : sound;
  return favour === hero.favour && giftDay === hero.giftDay && giftsKnown === hero.giftsKnown ? hero : { ...hero, favour, giftDay, giftsKnown };
}

/** When a clear takes the highest floor to the store's floor or past it, the report says the store is open. */
export function giftsOnDay(state: GameState, prior: GameState, _cause: DayCause): DayTurn {
  const opened = prior.highestFloor < STORE_FLOOR && state.highestFloor >= STORE_FLOOR;
  return { state, lines: opened ? [{ kind: 'opens', what: 'store' }] : [] };
}
