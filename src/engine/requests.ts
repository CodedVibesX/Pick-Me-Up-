// Requests: now and then a hero asks the Master for something. A day off, a thing of a kind they like, or a place
// beside someone they are tied to on the next climb. At most one is open on the island. A yes or a no moves mood
// and favour only: a request never gives anything in a fight and never makes anyone refuse a climb.
// Pure functions. Every draw is a lot keyed on the island day, never the game's dice.

import { ASK_LINES, ASK_MEMORY, ASK_PHRASES, NEVER_ASKS, type AskKind, type AskOutcome } from '../data/asks';
import { GIFT_KINDS } from '../data/gifts';
import { isTiedTo } from './bonds';
import type { DayCause, DayTurn } from './dayHook';
import { softCost, withFavour } from './favour';
import { canPay, cheapestOf, giveThing, likedKinds, storeOpen } from './gifts';
import { lot } from './lots';
import { OPENS } from './opens';
import { trackPlaces } from './progress';
import type { Action, ClimbSetup, ClimbState, GameState, HeroState, Job, PromiseOutcome, ReportLine, RequestState } from './types';

/** Every number of requests, in one place for the tuner. */
export const REQUEST_NUMBERS = {
  /** The floor whose first clear lets requests begin. */
  floor: OPENS.requests,
  /** Day turns after one request closes before the next can come. */
  gap: 2,
  /** The chance that a request comes on a day turn when one may. */
  chance: 0.6,
  /** Day turns an unanswered request waits before it lapses. */
  lapse: 2,
  /** Day turns after a yes that a promise of company waits for the next climb before it comes to nothing. */
  promiseDays: 4,
  /** Day turns running out on climbs or runs that make a hero want a day off. */
  daysOut: 3,
  /** Under this mood a hero wants a day off. */
  restMood: 50,
  /** A kept request: mood up to 100, and favour. */
  keptMood: 8,
  keptFavour: 2,
  /** A plain no. */
  noCost: 5,
  /** A request left to lapse. */
  lapseCost: 10,
  /** A broken promise: mood, and favour taken back. */
  brokenCost: 15,
  brokenFavour: 2,
};

/** How many memory lines a hero keeps, as everywhere else. */
const MEMORY_CAP = 40;

/** One thing a hero could ask for: the kind, and the gift kind or the other hero's id. */
export interface Reason {
  kind: AskKind;
  what?: string;
}

/** Why an answer cannot be given now, or null when it can. The screens put these in words. */
export type AnswerRefusal = 'none' | 'promised' | 'busy' | 'gone' | 'out' | 'price';

const named = (state: GameState, id: string): HeroState | undefined => state.roster.find((h) => h.id === id && h.named);

/** A hero's name: from the roster, else from the wall of the dead, else the id. */
export function nameOf(state: GameState, id: string): string {
  return state.roster.find((h) => h.id === id)?.name ?? state.ossuary.find((d) => d.id === id)?.name ?? id;
}

/** The shelf name of a gift kind, in small letters. */
export function kindWord(kind: string): string {
  const name = GIFT_KINDS.find((k) => k.id === kind)?.name ?? kind;
  return name[0].toLowerCase() + name.slice(1);
}

/** The thing a request of this kind names: the cheapest thing of the kind, in small letters, such as "a pot of pine tar". */
export function thingWord(kind: string): string {
  const thing = cheapestOf(kind);
  if (!thing) return kindWord(kind);
  return thing.name[0].toLowerCase() + thing.name.slice(1);
}

/** Fills the slots of a line for this request. */
function filled(state: GameState, r: { id: string; kind: AskKind; what?: string }, text: string): string {
  return text
    .replace('{name}', nameOf(state, r.id))
    .replace('{thing}', r.kind === 'thing' && r.what ? thingWord(r.what) : '')
    .replace('{other}', r.kind === 'company' && r.what ? nameOf(state, r.what) : '');
}

/** What the hero says when they ask. */
export function askLine(state: GameState, r: RequestState): string {
  return filled(state, r, ASK_LINES[r.kind]);
}

/** The line the hero keeps in memory for how the request ended. */
export function memoryOf(state: GameState, r: RequestState, outcome: AskOutcome): string {
  return ASK_MEMORY[outcome].replace('{ask}', filled(state, r, ASK_PHRASES[r.kind]));
}

/** Does the table forbid this hero to ask this? */
function forbidden(id: string, kind: AskKind, what?: string): boolean {
  if (kind === 'rest') return NEVER_ASKS.rest.includes(id);
  if (kind === 'company') return NEVER_ASKS.company.some(([a, b]) => a === id && b === what);
  return false;
}

/** Can this hero ask anything today? A living named hero who is not refusing and not hurt. */
const mayAsk = (h: HeroState): boolean => h.named && !h.hurt && h.refusing.length === 0;

/** Every reason this hero has to ask, in a fixed order: a day off, then things, then company. Empty if none. */
export function reasonsOf(state: GameState, hero: HeroState): Reason[] {
  if (!mayAsk(hero)) return [];
  const n = REQUEST_NUMBERS;
  const out: Reason[] = [];
  // A day off: worn by days out, or low in mood. Never the cook. A hero already resting who has not been out has it.
  const worn = hero.daysOut >= n.daysOut;
  if ((worn || hero.morale < n.restMood) && hero.job !== 'cook' && !(hero.job === 'rest' && !worn) && !forbidden(hero.id, 'rest')) out.push({ kind: 'rest' });
  // A thing of a kind they like. Kinds not yet tried come first; if every liked kind is known, any of them.
  if (storeOpen(state)) {
    const liked = likedKinds(hero);
    const fresh = liked.filter((k) => !hero.giftsKnown.includes(k));
    for (const what of fresh.length ? fresh : liked) out.push({ kind: 'thing', what });
  }
  // A place beside someone they are tied to: both living named climbers.
  if (hero.climber) {
    for (const o of state.roster) {
      if (o.id === hero.id || !o.named || !o.climber || !isTiedTo(state, hero.id, o.id) || forbidden(hero.id, 'company', o.id)) continue;
      out.push({ kind: 'company', what: o.id });
    }
  }
  return out;
}

/** Everyone who could ask on this day turn, in roster order, with their reasons. */
export function askers(state: GameState): { hero: HeroState; reasons: Reason[] }[] {
  return state.roster.map((hero) => ({ hero, reasons: reasonsOf(state, hero) })).filter((a) => a.reasons.length > 0);
}

/** A request from a reason, with no empty field, so a save reads it back equal. */
function requestOf(id: string, reason: Reason, since: number): RequestState {
  return reason.what === undefined ? { id, kind: reason.kind, since, promised: false } : { id, kind: reason.kind, what: reason.what, since, promised: false };
}

/**
 * The request this day turn brings, or null. One lot decides whether one comes at all, one picks who asks, and one
 * picks which of their reasons. Each is keyed on the day, so the same save always brings the same request.
 */
export function drawRequest(state: GameState): RequestState | null {
  const n = REQUEST_NUMBERS;
  if (state.request || state.highestFloor < n.floor || state.day < state.lastRequestDay + n.gap) return null;
  if (lot(state.salt, 'requests', state.day, 'comes') >= n.chance) return null;
  const pool = askers(state);
  if (pool.length === 0) return null;
  const who = pool[Math.floor(lot(state.salt, 'requests', state.day, 'who') * pool.length)];
  const why = who.reasons[Math.floor(lot(state.salt, 'requests', state.day, 'why') * who.reasons.length)];
  return requestOf(who.hero.id, why, state.day);
}

/** Changes one hero on the roster. */
function mapHero(state: GameState, id: string, change: (h: HeroState) => HeroState): GameState {
  return { ...state, roster: state.roster.map((h) => (h.id === id ? change(h) : h)) };
}

/**
 * The job a hero given a day off goes back to when the promise settles: the one they had, if they still rest and the
 * job has room. A place at the track that was taken meanwhile leaves them resting.
 */
function jobBack(state: GameState, hero: HeroState, was: Job | undefined): Job {
  if (!was || hero.job !== 'rest') return hero.job;
  if (was === 'training' && state.roster.filter((h) => h.id !== hero.id && h.job === 'training').length >= trackPlaces(state)) return hero.job;
  return was;
}

/** Closes the open request as it ended: mood, favour and a memory line for the one who asked. */
function settle(state: GameState, outcome: AskOutcome, day: number): GameState {
  const r = state.request!;
  const n = REQUEST_NUMBERS;
  const line = memoryOf(state, r, outcome);
  const closed = { ...state, request: null, lastRequestDay: day };
  return mapHero(closed, r.id, (hero) => {
    let h = hero;
    // A day off ends when its promise settles, kept or broken: the hero goes back to the job they had.
    if (r.kind === 'rest' && r.promised) {
      const job = jobBack(state, hero, r.was);
      if (job !== hero.job) h = { ...h, job };
    }
    if (outcome === 'kept') h = withFavour({ ...h, morale: Math.min(100, h.morale + n.keptMood) }, n.keptFavour);
    else if (outcome === 'broken') h = withFavour(softCost(h, n.brokenCost), -n.brokenFavour);
    else if (outcome === 'no') h = softCost(h, n.noCost);
    else if (outcome === 'lapsed') h = softCost(h, n.lapseCost);
    return { ...h, memory: [...h.memory, line].slice(-MEMORY_CAP) };
  });
}

/** Why the open request cannot be answered this way now, or null when it can. */
export function answerRefusal(state: GameState, yes: boolean): AnswerRefusal | null {
  const r = state.request;
  if (!r) return 'none';
  if (r.promised) return 'promised';
  if (state.phase !== 'hall' || state.climb || state.run) return 'busy';
  const hero = named(state, r.id);
  if (!hero) return 'gone';
  if (!yes) return null;
  // Nobody is promised a place beside someone who is gone.
  if (r.kind === 'company' && !(r.what && named(state, r.what))) return 'gone';
  // A day off cannot be given to someone who has already been out today.
  if (r.kind === 'rest' && hero.climbed) return 'out';
  if (r.kind === 'thing') {
    const thing = r.what ? cheapestOf(r.what) : undefined;
    if (!thing || !canPay(state, thing)) return 'price';
  }
  return null;
}

/** Handles the action 'answerRequest'. */
export function requestsAct(state: GameState, action: Action): GameState {
  if (action.type !== 'answerRequest' || answerRefusal(state, action.yes)) return state;
  const r = state.request!;
  if (!action.yes) return settle(state, 'no', state.day);
  if (r.kind === 'thing') {
    // The thing is bought and given as a gift is. The price was checked above.
    const given = giveThing(state, r.id, r.what!);
    return given ? settle(given, 'kept', state.day) : state;
  }
  // The promise counts its days from the yes.
  if (r.kind === 'company') return { ...state, request: { ...r, since: state.day, promised: true } };
  // A day off: the hero rests from now, and the job they had is kept to give back when it ends.
  // If the cook is sent to rest, the meal is thrown away, as with any job change.
  const hero = named(state, r.id)!;
  const meal = hero.job === 'cook' ? false : state.meal;
  const request: RequestState = hero.job === 'rest' ? { ...r, promised: true } : { ...r, promised: true, was: hero.job };
  return mapHero({ ...state, request, meal }, r.id, (h) => ({ ...h, job: 'rest', push: false }));
}

/**
 * Closes a request whose hero is dead or bound, at no cost. A request to go up beside someone who is dead or bound
 * comes to nothing at once, also at no cost, and the one who asked remembers it. Every action passes through this.
 */
export function requestsAfter(state: GameState): GameState {
  const r = state.request;
  if (!r) return state;
  if (!named(state, r.id)) return { ...state, request: null, lastRequestDay: state.day };
  if (r.kind === 'company' && !(r.what && named(state, r.what))) return settle(state, 'void', state.day);
  return state;
}

/** Is this a request the rules could read, from a named hero who lives here? */
function requestSound(game: GameState, v: unknown): v is RequestState {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const r = v as Partial<RequestState>;
  if (typeof r.id !== 'string' || !game.roster.some((h) => h.id === r.id && h.named)) return false;
  if (!Number.isInteger(r.since) || (r.since as number) < 0 || typeof r.promised !== 'boolean') return false;
  if (r.kind === 'rest') return r.what === undefined && (r.was === undefined || JOBS.includes(r.was));
  if (r.kind === 'thing') return typeof r.what === 'string' && GIFT_KINDS.some((k) => k.id === r.what);
  if (r.kind === 'company') return typeof r.what === 'string';
  return false;
}

const JOBS: Job[] = ['none', 'rest', 'training', 'cook'];

/** A loaded game with its request kept only if it is sound and its hero lives, and null otherwise. */
export function repairRequests(game: GameState): GameState {
  const request = requestSound(game, game.request) ? game.request : null;
  return request === game.request ? game : { ...game, request };
}

/**
 * What requests do when a day turns. `state` is the game after the roster work, with the new day set. `prior` is
 * the game before the action that turned the day: it still says who went out since the last turn.
 */
export function requestsOnDay(state: GameState, prior: GameState, _cause: DayCause): DayTurn {
  const day = state.day;
  const lines: ReportLine[] = [];
  let s = requestsAfter(state);
  const r = s.request;
  if (r) {
    const hero = named(s, r.id)!;
    if (!r.promised) {
      if (day - r.since >= REQUEST_NUMBERS.lapse) {
        s = settle(s, 'lapsed', day);
        lines.push({ kind: 'requestLapsed', id: r.id });
      }
    } else if (r.kind === 'rest') {
      // Kept if the hero stayed home and kept resting until the day turned. A climb or a run breaks it.
      const was = prior.roster.find((h) => h.id === r.id);
      const went = !!was?.climbed || hero.daysOut > 0;
      const outcome = went || was?.job !== 'rest' ? 'broken' : 'kept';
      s = settle(s, outcome, day);
      lines.push({ kind: 'promise', id: r.id, outcome });
    } else if (r.kind === 'company' && (!hero.climber || day - r.since >= REQUEST_NUMBERS.promiseDays)) {
      // One who is no longer a climber has no next climb to keep it on, and a promise nobody could keep for days
      // comes to nothing rather than block every request after it.
      s = settle(s, 'void', day);
      lines.push({ kind: 'promise', id: r.id, outcome: 'void' });
    }
  }
  const fresh = drawRequest(s);
  if (fresh) {
    s = { ...s, request: fresh };
    lines.push(fresh.what === undefined ? { kind: 'request', id: fresh.id, ask: fresh.kind } : { kind: 'request', id: fresh.id, ask: fresh.kind, what: fresh.what });
  }
  return { state: s, lines };
}

/** The codes a climb keeps in its scratch for a promise it settled as it set out. Nothing in the fight reads them. */
const PROMISE_CODES: PromiseOutcome[] = ['kept', 'broken', 'void'];

/** Settles the promise as the climb sets out, and marks the climb so its result card can say how it ended. */
function settledByClimb(state: GameState, outcome: PromiseOutcome): GameState {
  const id = state.request!.id;
  const s = settle(state, outcome, state.day);
  const climb = s.climb;
  const at = climb ? climb.heroes.findIndex((h) => h.id === id) : -1;
  if (!climb || at < 0) return s;
  return { ...s, climb: { ...climb, scratch: { ...climb.scratch, promise: PROMISE_CODES.indexOf(outcome) + 1, promiseBy: at } } };
}

/** Called once a climb has started, with the party that went. Settles a promise that this party settles. */
export function onClimbStart(state: GameState, setup: ClimbSetup): GameState {
  const r = state.request;
  if (!r || !r.promised) return state;
  const party = setup.slots.filter((id) => id !== '');
  if (!party.includes(r.id)) return state;
  if (r.kind === 'rest') return settledByClimb(state, 'broken');
  if (r.kind !== 'company') return state;
  if (r.what && party.includes(r.what)) return settledByClimb(state, 'kept');
  const other = r.what ? state.roster.find((h) => h.id === r.what) : undefined;
  const cannot = !other || other.hurt || other.refusing.length > 0 || !other.climber || other.job === 'cook';
  return settledByClimb(state, cannot ? 'void' : 'broken');
}

/** The promise a climb settled as it set out, read back from its scratch for the result card, or null. */
export function promiseOfClimb(climb: ClimbState): { id: string; outcome: PromiseOutcome } | null {
  const outcome = PROMISE_CODES[(climb.scratch.promise ?? 0) - 1];
  const hero = climb.heroes[climb.scratch.promiseBy ?? -1];
  return outcome && hero ? { id: hero.id, outcome } : null;
}
