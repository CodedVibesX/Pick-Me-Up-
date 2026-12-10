// The parts of a storm of random actions that knows the actions of growth: the player's dice, starting games, a
// random player, and the rules checked after every single action.

import { CAST } from '../src/data/cast';
import { GIFTS } from '../src/data/gifts';
import { HALLMARKS } from '../src/data/hallmarks';
import { isFit } from '../src/engine/bonds';
import { FLOORS } from '../src/engine/floors';
import { loadGame, newGame, saveGame, step } from '../src/engine/game';
import { readSave } from '../src/ports/saves';
import { heldBy, slotsOf } from '../src/engine/hallmarks';
import { OPENS } from '../src/engine/opens';
import { REQUEST_NUMBERS } from '../src/engine/requests';
import { rankCap } from '../src/engine/progress';
import { nextFloat, seedRng } from '../src/engine/rng';
import { canRun } from '../src/engine/stoneRun';
import { startingRanks } from '../src/engine/summon';
import { canTemper } from '../src/engine/tempering';
import type { Action, ClimbSetup, GameState, HeroState, Job, RngState, Tactic } from '../src/engine/types';
import { giant, hall, makeHero, wall } from './helpers';
import { sameData } from './sameData';

// ----- the player's dice, apart from the game's --------------------------------------------

export class Dice {
  private r: RngState;
  constructor(seed: number) {
    this.r = seedRng(seed);
  }
  float(): number {
    const [f, r] = nextFloat(this.r);
    this.r = r;
    return f;
  }
  int(lo: number, hi: number): number {
    return lo + Math.floor(this.float() * (hi - lo + 1));
  }
  pick<T>(items: readonly T[]): T {
    return items[this.int(0, items.length - 1)];
  }
  chance(p: number): boolean {
    return this.float() < p;
  }
  shuffle<T>(items: readonly T[]): T[] {
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}

const BASE_DATE = '2030-01-01';
const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// ----- starting games ---------------------------------------------------------------------

export function realStart(seed: number, dice: Dice): GameState {
  let s = step(newGame(seed), { type: 'begin' });
  s = step(s, { type: 'pickTutorial', id: dice.pick(CAST.filter((h) => h.tutorialPick).map((h) => h.id)) });
  s = step(s, { type: 'pull', banner: 'standard', count: 10 });
  s = step(s, { type: 'answerOffer', accept: dice.chance(0.5) });
  return s;
}

/** A game well on its way: floors cleared, stones and catalysts in hand, heroes of many levels, some strong. */
export function grownStart(seed: number, dice: Dice): GameState {
  const roll = dice.float();
  const highestFloor = roll < 0.25 ? dice.int(0, 5) : roll < 0.5 ? 5 : dice.int(6, 14);
  const tier = highestFloor >= 10 && dice.chance(0.5) ? 2 : 1;
  const training = highestFloor >= 2 ? dice.int(1, tier === 2 ? 4 : 3) : 1;
  // Ranks past 5 open only once the floor that wakes growth is cleared.
  const cap = highestFloor < OPENS.growth ? 5 : 4 + (tier === 2 ? training : Math.min(training, 3));
  const roster: HeroState[] = [];
  let climbers = 0;
  for (const def of dice.shuffle(CAST).slice(0, dice.int(3, 8))) {
    const skillRanks: Record<string, number> = { ...startingRanks(def.skills, def.star) };
    for (const id of Object.keys(skillRanks)) if (dice.chance(0.6)) skillRanks[id] = dice.int(1, cap);
    const climber = climbers < 6 && dice.chance(0.8);
    if (climber) climbers += 1;
    const statRoll = dice.float();
    const stats = statRoll < 0.35 ? giant('x').stats : statRoll < 0.5 ? wall('x').stats : undefined;
    const hurt = dice.chance(0.08);
    roster.push(makeHero(def.id, def.role, def.star, {
      ...(stats ? { stats } : {}),
      level: dice.chance(0.4) ? dice.int(14, 20) : dice.int(1, 20),
      climber,
      morale: dice.chance(0.3) ? dice.int(20, 45) : dice.int(20, 100),
      bond: dice.int(0, 4),
      skillRanks,
      hurt,
      hurtUntil: hurt && dice.chance(0.5) ? 0 : 0,
      job: dice.chance(0.25) ? 'rest' : 'none',
    }));
  }
  const spares = dice.int(0, 2);
  for (let i = 1; i <= spares; i++) {
    roster.push(makeHero('spare-' + String(i).padStart(4, '0'), dice.pick(['front', 'back'] as const), 1, { named: false, climber: false, morale: 50, name: 'Odo the carter' }));
  }
  return hall(roster, seed, {
    highestFloor,
    floorsKnown: FLOORS.filter((f) => f.number <= highestFloor).map((f) => f.number),
    fillerCount: spares,
    lastSeenDate: BASE_DATE,
    day: dice.int(1, 30),
    grit: dice.int(0, 40000),
    keystones: dice.int(0, 400),
    stones: { ember: dice.int(0, 12), tide: dice.int(0, 12), gale: dice.int(0, 12) },
    catalysts: dice.int(0, 4),
    tier,
    buildings: { ...newGame(1).buildings, training },
  });
}

// ----- the random player ----------------------------------------------------------------

const JOBS: Job[] = ['none', 'rest', 'training', 'cook'];
const TACTICS: Tactic[] = ['aggressive', 'steady', 'cautious'];

function setupFor(s: GameState, dice: Dice): ClimbSetup {
  const fit = s.roster.filter((h) => (!h.named || (h.climber && isFit(h) && h.job !== 'cook')) && h.fracture < 5);
  const pool = dice.chance(0.8) && fit.some((h) => h.named) ? fit : s.roster;
  const ids = dice.shuffle(pool.map((h) => h.id)).slice(0, dice.int(1, 5));
  const leader = ids.find((id) => s.roster.find((h) => h.id === id)?.named) ?? ids[0] ?? 'nobody';
  const top = Math.min(FLOORS.length, s.highestFloor + 1);
  const floor = dice.chance(0.5) ? top : dice.int(1, top);
  const narrow = FLOORS.find((f) => f.number === floor)?.rule === 'narrow';
  const slots = [...ids, '', '', '', '', ''].slice(0, 5) as ClimbSetup['slots'];
  if (narrow && slots[1] !== '') {
    const gap = slots.indexOf('', 2);
    if (gap >= 0) slots[gap] = slots[1];
    slots[1] = '';
  }
  return { floor, slots, leader, tactic: dice.pick(TACTICS), scout: dice.chance(0.1) };
}

export function randomAction(s: GameState, dice: Dice): Action {
  const anyId = () => (s.roster.length > 0 && dice.chance(0.95) ? dice.pick(s.roster).id : 'nobody');
  if (s.run && dice.chance(0.6)) return dice.chance(0.5) ? { type: 'runOn' } : { type: 'runHome' };
  if (s.temperCard && dice.chance(0.5)) {
    const h = s.roster.find((r) => r.id === s.temperCard!.id);
    if (h?.hallmarkOffer && dice.chance(0.7)) return { type: 'pickHallmark', id: h.id, hallmark: dice.pick(h.hallmarkOffer) };
    return { type: 'clearTemperCard' };
  }
  if (s.climb && !s.climb.done && dice.chance(0.8)) return dice.chance(0.4) ? { type: 'climbSkip' } : { type: 'climbRound' };
  if (s.climb && s.climb.done && dice.chance(0.8)) return { type: 'climbConclude' };
  const base = s.lastSeenDate ?? BASE_DATE;
  const choices: [number, () => Action][] = [
    [18, () => ({ type: 'enterClimb', setup: setupFor(s, dice) })],
    [14, () => ({ type: 'returnTo', today: dice.chance(0.85) ? addDays(base, dice.int(1, 2)) : addDays(base, -dice.int(0, 3)) })],
    [8, () => ({ type: 'setJob', id: anyId(), job: dice.pick(JOBS), push: dice.chance(0.5) })],
    [3, () => ({ type: 'setClimber', id: anyId(), climber: dice.chance(0.6) })],
    [3, () => ({ type: 'readReports' })],
    [4, () => ({ type: 'clearResult' })],
    [3, () => {
      const ids = dice.shuffle(s.roster.map((h) => h.id));
      return { type: 'bind', hostId: ids[0] ?? 'nobody', donorIds: ids.slice(1, 1 + dice.int(1, 2)) };
    }],
    [1, () => ({ type: 'firstTalk', id: anyId() })],
    // growth
    [8, () => {
      const ready = s.roster.filter((h) => canTemper(s, h));
      return { type: 'temper', id: ready.length && dice.chance(0.8) ? dice.pick(ready).id : anyId() };
    }],
    [3, () => {
      const offered = s.roster.filter((h) => h.hallmarkOffer);
      if (offered.length && dice.chance(0.8)) {
        const h = dice.pick(offered);
        return { type: 'pickHallmark', id: h.id, hallmark: dice.pick(h.hallmarkOffer!) };
      }
      return { type: 'pickHallmark', id: anyId(), hallmark: dice.pick(HALLMARKS).id };
    }],
    [2, () => ({ type: 'clearTemperCard' })],
    [8, () => {
      const fit = s.roster.filter(canRun);
      const ids = dice.chance(0.85) ? dice.shuffle(fit).slice(0, dice.int(1, 3)).map((h) => h.id) : dice.shuffle(s.roster).slice(0, dice.int(0, 4)).map((h) => h.id);
      return { type: 'runStart', ids };
    }],
    [3, () => ({ type: 'runOn' })],
    [3, () => ({ type: 'runHome' })],
    [6, () => ({ type: 'giveGift', id: anyId(), thing: dice.chance(0.95) ? dice.pick(GIFTS).id : 'nothing' })],
    [5, () => ({ type: 'answerRequest', yes: dice.chance(0.6) })],
    [3, () => ({ type: 'upgradeBuilding', building: dice.chance(0.9) ? 'training' : 'forge' })],
    [2, () => ({ type: 'buyRing' })],
    [4, () => ({ type: 'makeCatalyst', sure: dice.chance(0.5) })],
    [4, () => {
      const hurt = s.roster.filter((h) => h.hurt);
      return { type: 'mend', id: hurt.length && dice.chance(0.8) ? dice.pick(hurt).id : anyId() };
    }],
  ];
  let roll = dice.float() * choices.reduce((n, [w]) => n + w, 0);
  for (const [w, make] of choices) {
    roll -= w;
    if (roll < 0) return make();
  }
  return { type: 'readReports' };
}

// ----- the rules ------------------------------------------------------------------------

export const RULES = [
  'no action throws',
  'a save loads back equal',
  'no currency, stone or catalyst is under 0 or broken',
  'no star is above 6, a star never falls, and a birth star never changes',
  'nobody is both dead and on the roster',
  'nobody gone is on a run, on the tempering card, or in a request',
  'no climb is open while a run is open',
  'every mood is a whole number from 0 to 100',
  'gifts and requests never raise a bond past 3',
  'nothing from growth moves before its floor opens it',
  'while a run is open only the run moves',
  'held hallmarks never pass the slots of the star',
  'a hero hurt by a run stays hurt until the day it is over',
  'skill ranks stay within the cap',
  'an action of growth never moves the game dice',
  'the save reader of the browser takes every save',
  'the tempering card closes when its hero is gone',
  'a request to go beside someone closes when they are gone',
  'a promise of company never waits past its days',
] as const;
export type Rule = (typeof RULES)[number];

export interface Tally {
  broken: Map<Rule, string[]>;
  seen: Record<string, number>;
}
export const newTally = (): Tally => ({ broken: new Map(RULES.map((r) => [r, []])), seen: {} });

const GROWTH_SCRATCH = /^(h\d+_m_|p_)/;
const WHILE_RUN = new Set(['runOn', 'runHome', 'readReports', 'remember', 'setFlag']);

export function check(prev: GameState, action: Action, next: GameState, where: string, t: Tally): void {
  const fail = (rule: Rule, text: string) => {
    const list = t.broken.get(rule)!;
    if (list.length < 3) list.push(`${where} ${JSON.stringify(action).slice(0, 140)}: ${text}`);
  };
  const seen = (what: string) => (t.seen[what] = (t.seen[what] ?? 0) + 1);
  const was = new Map(prev.roster.map((h) => [h.id, h]));
  const living = new Set(next.roster.map((h) => h.id));
  if (next !== prev) seen('moved ' + action.type);

  // Money and stones.
  const counts: [string, unknown][] = [['grit', next.grit], ['keystones', next.keystones], ['catalysts', next.catalysts], ['presses', next.presses], ...Object.entries(next.stones).map(([k, v]): [string, unknown] => ['stone ' + k, v])];
  for (const [what, v] of counts) if (!Number.isInteger(v) || (v as number) < 0) fail('no currency, stone or catalyst is under 0 or broken', `${what} at ${v}`);

  // Stars.
  for (const h of next.roster) {
    const b = was.get(h.id);
    if (h.star > 6) fail('no star is above 6, a star never falls, and a birth star never changes', `${h.id} at ${h.star}`);
    if (b && (h.star < b.star || h.birthStar !== b.birthStar)) fail('no star is above 6, a star never falls, and a birth star never changes', `${h.id} from ${b.star}/${b.birthStar} to ${h.star}/${h.birthStar}`);
    if (h.star > b?.star!) seen('tempered to ' + h.star);
  }
  for (const d of next.ossuary) if (d.star > 6) fail('no star is above 6, a star never falls, and a birth star never changes', `dead ${d.id} at ${d.star}`);

  // The dead.
  for (const d of next.ossuary) if (living.has(d.id)) fail('nobody is both dead and on the roster', d.id);

  // Nobody gone in a run, a card or a request.
  if (next.run) for (const id of next.run.party) if (!living.has(id)) fail('nobody gone is on a run, on the tempering card, or in a request', `run holds ${id}`);
  const cardGone = !!next.temperCard && !living.has(next.temperCard.id);
  if (cardGone) fail('the tempering card closes when its hero is gone', `card holds ${next.temperCard!.id}`);
  if (next.request) {
    if (!living.has(next.request.id)) fail('nobody gone is on a run, on the tempering card, or in a request', `request from ${next.request.id}`);
    if (next.request.kind === 'company' && next.request.what && !living.has(next.request.what)) fail('a request to go beside someone closes when they are gone', `request to go beside ${next.request.what}, who is gone (promised ${next.request.promised})`);
    if (next.request.kind === 'company' && next.request.promised && next.day - next.request.since >= REQUEST_NUMBERS.promiseDays) fail('a promise of company never waits past its days', `promised on day ${next.request.since}, still open on day ${next.day}`);
    seen('request ' + next.request.kind + (next.request.promised ? ' promised' : ''));
  }

  const GROWTH_ACTIONS = ['temper', 'pickHallmark', 'clearTemperCard', 'runStart', 'runOn', 'runHome', 'giveGift', 'answerRequest', 'upgradeBuilding', 'buyRing', 'makeCatalyst', 'mend'];
  if (GROWTH_ACTIONS.includes(action.type) && next.rng.s !== prev.rng.s) fail('an action of growth never moves the game dice', `${prev.rng.s} to ${next.rng.s}`);
  if (next.run && next.climb) fail('no climb is open while a run is open', 'both');
  if (prev.run && !WHILE_RUN.has(action.type) && next !== prev) fail('while a run is open only the run moves', action.type);

  for (const h of next.roster) {
    if (!Number.isInteger(h.morale) || h.morale < 0 || h.morale > 100) fail('every mood is a whole number from 0 to 100', `${h.id} at ${h.morale}`);
    const b = was.get(h.id);
    // A first clear raises the bond of the one who did most, as before growth. Only gifts and requests are held to 3.
    const byGrowth = action.type === 'giveGift' || action.type === 'answerRequest' || action.type === 'returnTo' || action.type === 'enterClimb';
    if (b && h.bond > b.bond && h.bond > 3 && byGrowth) fail('gifts and requests never raise a bond past 3', `${h.id} from ${b.bond} to ${h.bond}`);
    if (heldBy(h).length > slotsOf(h)) fail('held hallmarks never pass the slots of the star', `${h.id} star ${h.star} holds ${heldBy(h).join(', ')}`);
    if (h.hurtUntil > next.day && !h.hurt) fail('a hero hurt by a run stays hurt until the day it is over', `${h.id} until ${h.hurtUntil} on day ${next.day}`);
    for (const [id, rank] of Object.entries(h.skillRanks)) if (rank > rankCap(next) || rank < 1) fail('skill ranks stay within the cap', `${h.id} ${id} at ${rank} with cap ${rankCap(next)}`);
    if (h.hurtUntil > 0) seen('run hurt');
    if (h.hallmarks.length) seen('hallmark picked');
  }

  // Floors that open growth.
  const before = prev.highestFloor;
  const gate = (rule: boolean, text: string) => rule && fail('nothing from growth moves before its floor opens it', text);
  const clear6 = action.type === 'climbConclude' && prev.highestFloor < 6 && next.highestFloor >= 6;
  if (before < 5) {
    gate(next.run !== null && prev.run === null, 'a run opened');
    gate(next.runDay !== prev.runDay, 'the run day moved');
    // The clear that opens floor 5 turns a day, and that day may bring the first request.
    gate(next.request !== null && prev.request === null && next.highestFloor < 5, 'a request came');
    // Stones are spent by a tempering. Only the run and the clear of floor 6 bring them.
    gate(!clear6 && action.type !== 'temper' && JSON.stringify(next.stones) !== JSON.stringify(prev.stones), 'stones moved');
    gate(action.type === 'giveGift' && next !== prev, 'a gift was given');
    gate(action.type === 'makeCatalyst' && action.sure && next !== prev, 'a sure catalyst was sold');
  }
  if (before < 2) gate(next.buildings.training !== prev.buildings.training, 'the training ground rose');
  if (before < 8) gate(action.type === 'mend' && next !== prev, 'a mend was made');
  if (before < 10) gate(next.tier !== prev.tier, 'the second ring was bought');
  if (action.type === 'climbConclude' && next !== prev && !prev.run) {
    const s0 = prev.stones;
    const s1 = next.stones;
    const moved = s0.ember !== s1.ember || s0.tide !== s1.tide || s0.gale !== s1.gale;
    const paysStones = prev.highestFloor < 6 && next.highestFloor >= 6;
    if (moved && !paysStones) fail('nothing from growth moves before its floor opens it', `stones moved on a clear of floor ${prev.climb?.setup.floor}`);
    if (paysStones && !(s1.ember === s0.ember + 1 && s1.tide === s0.tide + 1 && s1.gale === s0.gale + 1)) fail('nothing from growth moves before its floor opens it', 'the first clear of floor 6 did not pay one of each');
  }
  if (action.type === 'enterClimb' && !prev.climb && next.climb) {
    seen('climb entered' + (before < 6 ? ' before 6' : ' after 6'));
    if (before < 6) {
      const keys = Object.keys(next.climb.scratch).filter((k) => GROWTH_SCRATCH.test(k) || k === 'growth');
      if (keys.length) fail('nothing from growth moves before its floor opens it', `climb on floor ${action.setup.floor} holds ${keys.join(', ')}`);
      if (next.climb.heroes.some((h) => h.marks && h.marks.length)) fail('nothing from growth moves before its floor opens it', 'a hero in the climb holds hallmarks');
    }
  }

  const read = readSave(saveGame(next));
  if (!read.ok) fail('the save reader of the browser takes every save', read.reason);
  const loaded = loadGame(saveGame(next));
  const diff = loaded ? sameData(loaded, next) : 'loadGame gave null';
  if (diff) fail('a save loads back equal', diff);
}

// ----- the runs ---------------------------------------------------------------------------

const GAMES = Number(process.env.STORM_GAMES ?? 120);
const ACTIONS = 300;

export function playGame(seed: number, kind: 'real' | 'grown', t: Tally | null): GameState {
  const dice = new Dice(seed * 104729 + (kind === 'real' ? 11 : 23));
  let s = kind === 'real' ? realStart(seed, dice) : grownStart(seed, dice);
  for (let i = 0; i < ACTIONS; i++) {
    const action = randomAction(s, dice);
    let next: GameState;
    try {
      next = step(s, action);
    } catch (e) {
      if (t) {
        const list = t.broken.get('no action throws')!;
        if (list.length < 3) list.push(`${kind} game ${seed}, action ${i} ${JSON.stringify(action).slice(0, 140)}: ${(e as Error).message}`);
      }
      return s;
    }
    if (t) check(s, action, next, `${kind} game ${seed}, action ${i}:`, t);
    s = next;
  }
  return s;
}

let stormed: Tally | null = null;
export function storm(): Tally {
  if (stormed) return stormed;
  const t = newTally();
  for (let seed = 1; seed <= GAMES; seed++) {
    playGame(seed, 'real', t);
    playGame(seed, 'grown', t);
    playGame(seed + 5000, 'grown', t);
  }
  stormed = t;
  return t;
}

