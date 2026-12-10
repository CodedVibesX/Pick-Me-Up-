// A seeded random player goes through the one door, step(), and the rules of the island are checked after
// every single action. Then direct tests for the order of events when a day turns (spec section 1, steps 1 to 9).

import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { isFit, pairKey, passivesOf } from '../src/engine/bonds';
import { FLOORS, floorByNumber } from '../src/engine/floors';
import { loadGame, newGame, saveGame, step } from '../src/engine/game';
import { daysToNextRank, MAX_RANK, UNREAD_CAP } from '../src/engine/island';
import { rankCap, trackPlaces } from '../src/engine/progress';
import { nextFloat, seedRng } from '../src/engine/rng';
import { startingRanks } from '../src/engine/summon';
import type { Action, ClimbSetup, GameState, HeroState, Job, Order, ReportLine, RngState, Tactic } from '../src/engine/types';
import { away, giant, hall, makeHero, play, runClimb, setupOf, wall } from './helpers';

// ----- small readers ------------------------------------------------------------------

const hero = (state: GameState, id: string) => state.roster.find((h) => h.id === id)!;
const lastReport = (state: GameState) => state.reports[state.reports.length - 1];
const line = <K extends ReportLine['kind']>(state: GameState, kind: K) =>
  lastReport(state).lines.find((l) => l.kind === kind) as Extract<ReportLine, { kind: K }> | undefined;
const isDate = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text);
const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const BASE_DATE = '2030-01-01';
const count = (h: HeroState, why: 'low' | 'grief') => h.refusing.filter((r) => r.why === why).length;

/** Equal as data: what a save would keep. A field set to undefined counts as absent, as it does in JSON. */
function sameData(a: unknown, b: unknown, path = '$'): string | null {
  if (typeof a === 'number' && typeof b === 'number') return Object.is(a, b) || (a === 0 && b === 0) ? null : `${path}: ${a} against ${b}`;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b ? null : `${path}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${path}: list against object`;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return `${path}: length ${a.length} against ${b.length}`;
    for (let i = 0; i < a.length; i++) {
      const d = sameData(a[i], b[i], `${path}[${i}]`);
      if (d) return d;
    }
    return null;
  }
  const ao = a as Record<string, unknown>;
  const bo = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(ao), ...Object.keys(bo)]);
  for (const k of keys) {
    if (ao[k] === undefined && bo[k] === undefined) continue;
    const d = sameData(ao[k], bo[k], `${path}.${k}`);
    if (d) return d;
  }
  return null;
}

// ----- the player's own dice, kept apart from the game's ----------------------------------

class Dice {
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

// ----- starting games ---------------------------------------------------------------------

/** The real first session: the title, a first hero, the ten pull and the warden's offer. */
function realStart(seed: number, dice: Dice): GameState {
  let s = step(newGame(seed), { type: 'begin' });
  s = step(s, { type: 'pickTutorial', id: dice.pick(CAST.filter((h) => h.tutorialPick).map((h) => h.id)) });
  s = step(s, { type: 'pull', banner: 'standard', count: 10 });
  s = step(s, { type: 'answerOffer', accept: dice.chance(0.5) });
  if (s.phase !== 'hall') throw new Error('the first session did not reach the Hall');
  return s;
}

const GIANT_STATS = giant('x').stats;
const WALL_STATS = wall('x').stats;

/** A hand made roster: cast heroes and plain ones, strong and weak, some low, some refusing, some spare hands. */
function handStart(seed: number, dice: Dice): GameState {
  const roster: HeroState[] = [];
  let climbers = 0;
  const statsFor = () => {
    const roll = dice.float();
    return roll < 0.45 ? { stats: GIANT_STATS } : roll < 0.65 ? { stats: WALL_STATS } : {};
  };
  const moodFor = () => (dice.chance(0.3) ? dice.int(14, 26) : dice.int(0, 100));
  const refusalsFor = () => {
    const out: HeroState['refusing'] = [];
    if (dice.chance(0.15)) out.push({ why: 'grief', over: 'Someone' });
    if (dice.chance(0.15)) out.push({ why: 'low' });
    return dice.chance(0.5) ? out : out.reverse();
  };
  for (const def of dice.shuffle(CAST).slice(0, dice.int(2, 7))) {
    const skillRanks: Record<string, number> = {};
    const skillProgress: Record<string, number> = {};
    // What a hero of this birth star holds on arrival, by the one rule. A three star may have shown its first skill since.
    Object.assign(skillRanks, startingRanks(def.skills, def.star));
    if (def.star === 3 && dice.chance(0.3)) skillRanks[def.skills[0].id] = dice.int(1, 3);
    for (const [id, rank] of Object.entries(skillRanks)) if (rank < MAX_RANK && dice.chance(0.3)) skillProgress[id] = dice.int(0, daysToNextRank(rank) - 1);
    const climber = climbers < 6 && (def.star >= 4 || dice.chance(0.6));
    if (climber) climbers += 1;
    roster.push(makeHero(def.id, def.role, def.star, {
      ...statsFor(), climber, morale: moodFor(), refusing: refusalsFor(), skillRanks, skillProgress,
      fracture: dice.chance(0.08) ? 5 : dice.int(0, 3), job: dice.chance(0.3) ? 'rest' : 'none',
    }));
  }
  for (const id of ['ana', 'bo', 'cy', 'dee'].slice(0, dice.int(1, 4))) {
    const climber = climbers < 6;
    if (climber) climbers += 1;
    // A named hero is three to five star. The same draw as before, moved up by two.
    roster.push(makeHero(id, dice.pick(['front', 'back', 'medic', 'scout', 'caster'] as const), dice.int(1, 3) + 2, {
      ...statsFor(), climber, morale: moodFor(), refusing: refusalsFor(), job: dice.chance(0.3) ? 'rest' : 'none',
    }));
  }
  const spares = dice.int(0, 3);
  for (let i = 1; i <= spares; i++) {
    roster.push(makeHero('spare-' + String(i).padStart(4, '0'), dice.pick(['front', 'back'] as const), 1, { named: false, climber: false, morale: 50, name: 'Odo the carter', ...statsFor() }));
  }
  const named = roster.filter((h) => h.named);
  const pairBonds: Record<string, number> = {};
  for (let i = 0; i < dice.int(0, 4); i++) {
    const a = dice.pick(named).id;
    const b = dice.pick(roster).id;
    if (a !== b) pairBonds[pairKey(a, b)] = dice.int(1, 3);
  }
  return hall(roster, seed, {
    highestFloor: dice.int(0, 5),
    fillerCount: spares,
    pairBonds,
    lastSeenDate: dice.chance(0.5) ? BASE_DATE : null,
  });
}

// ----- the random player ----------------------------------------------------------------

const JOBS: Job[] = ['none', 'rest', 'training', 'cook'];
const TACTICS: Tactic[] = ['aggressive', 'steady', 'cautious'];

function slotsOf(ids: string[], dice: Dice): ClimbSetup['slots'] {
  return dice.shuffle([...ids, '', '', '', '', ''].slice(0, 5)) as ClimbSetup['slots'];
}

/** On a narrow floor a sensible player puts one in front: a second one there moves to an empty place behind, or stays home. */
function narrowed(floor: number, slots: ClimbSetup['slots']): ClimbSetup['slots'] {
  if (floorByNumber(floor)?.rule !== 'narrow' || slots[0] === '' || slots[1] === '') return slots;
  const out = [...slots] as ClimbSetup['slots'];
  const gap = out.indexOf('', 2);
  if (gap >= 0) out[gap] = out[1];
  out[1] = '';
  return out;
}

function floorFor(s: GameState, dice: Dice): number {
  const top = Math.min(FLOORS.length, s.highestFloor + 1);
  return dice.chance(0.5) ? top : dice.int(1, top);
}

/** A party a player would really send: fit named climbers and spare hands, led by a named one. */
function sensibleSetup(s: GameState, dice: Dice): ClimbSetup | null {
  const fit = s.roster.filter((h) => h.named && h.climber && isFit(h) && h.job !== 'cook');
  if (fit.length === 0) return null;
  const leader = dice.pick(fit);
  const rest = dice.shuffle(s.roster.filter((h) => h.id !== leader.id && h.fracture < 5 && (!h.named || fit.includes(h))));
  const ids = [leader.id, ...rest.slice(0, dice.int(0, 4)).map((h) => h.id)];
  const floor = floorFor(s, dice);
  return { floor, slots: narrowed(floor, slotsOf(ids, dice)), leader: leader.id, tactic: dice.pick(TACTICS), scout: dice.chance(0.15) };
}

/** Any party at all, refusing heroes, cooks and trainees included. Most of these should be turned away. */
function wildSetup(s: GameState, dice: Dice): ClimbSetup {
  const ids = dice.shuffle(s.roster.map((h) => h.id)).slice(0, dice.int(1, 5));
  if (ids.length === 0) ids.push('nobody');
  return { floor: dice.int(1, FLOORS.length + 1), slots: slotsOf(ids, dice), leader: dice.chance(0.9) ? dice.pick(ids) : 'nobody', tactic: dice.pick(TACTICS), scout: dice.chance(0.2) };
}

function randomOrder(s: GameState, dice: Dice): Order {
  const c = s.climb!;
  const roll = dice.float();
  if (roll < 0.3) return { type: 'focus', enemy: dice.pick(c.enemies).key };
  if (roll < 0.55) return { type: 'cover', ally: dice.pick(c.heroes).id };
  if (roll < 0.75) return { type: 'item', hero: dice.pick(c.heroes).id };
  return { type: 'retreat' };
}

function randomDate(s: GameState, dice: Dice): string {
  const base = s.lastSeenDate ?? BASE_DATE;
  const roll = dice.float();
  if (roll < 0.04) return dice.pick(['', 'soon', '2030-1-02', '01/02/2030']);
  if (roll < 0.22) return base;
  if (roll < 0.4) return addDays(base, -dice.int(1, 40));
  return addDays(base, dice.int(1, 3));
}

function randomAction(s: GameState, dice: Dice): Action {
  const anyId = () => (s.roster.length > 0 && dice.chance(0.95) ? dice.pick(s.roster).id : 'nobody');
  if (s.climb && !s.climb.done && dice.chance(0.75)) {
    if (dice.chance(0.15)) return { type: 'climbSkip' };
    return dice.chance(0.35) ? { type: 'climbRound', order: randomOrder(s, dice) } : { type: 'climbRound' };
  }
  if (s.climb && s.climb.done && dice.chance(0.75)) return { type: 'climbConclude' };
  const choices: [number, () => Action][] = [
    [24, () => ({ type: 'enterClimb', setup: (dice.chance(0.8) && sensibleSetup(s, dice)) || wildSetup(s, dice) })],
    [16, () => ({ type: 'returnTo', today: randomDate(s, dice) })],
    [16, () => (dice.chance(0.5)
      ? { type: 'setJob', id: anyId(), job: dice.pick(JOBS) }
      : { type: 'setJob', id: anyId(), job: dice.pick(JOBS), push: dice.chance(0.5) })],
    [5, () => ({ type: 'setClimber', id: anyId(), climber: dice.chance(0.6) })],
    [4, () => ({ type: 'restTheIdle' })],
    [4, () => ({ type: 'readReports' })],
    [2, () => {
      const ids = dice.shuffle(s.roster.map((h) => h.id));
      return { type: 'bind', hostId: ids[0] ?? 'nobody', donorIds: ids.slice(1, 1 + dice.int(1, 3)) };
    }],
    [2, () => ({ type: 'upgradeDormitory' })],
    [3, () => ({ type: 'dailyPull', today: randomDate(s, dice) })],
    [3, () => ({ type: 'firstTalk', id: anyId() })],
    [4, () => ({ type: 'clearResult' })],
    [1, () => ({ type: 'climbRound' })],
    [1, () => ({ type: 'climbSkip' })],
    [1, () => ({ type: 'climbConclude' })],
  ];
  let roll = dice.float() * choices.reduce((n, [w]) => n + w, 0);
  for (const [w, make] of choices) {
    roll -= w;
    if (roll < 0) return make();
  }
  return { type: 'readReports' };
}

// ----- the invariants -------------------------------------------------------------------

const RULES = [
  'every mood is a whole number from 0 to 100',
  'a refusing hero, the cook and a hurt hero never appear in a climb',
  'a party with a refusing, hurt or cooking member is turned away whole',
  'nobody holds more than one grief and one low refusal',
  'the day never goes down and rises by at most 1 per action',
  'the day turns only on a return on a later date or a first clear',
  'a return on the same date changes nothing, and one on an earlier date only follows the clock back',
  'a return during a climb gives back the very same state',
  'a failed, called back, scout or repeat climb never changes the day',
  'there is at most one cook',
  'there are at most three in training',
  'the meal is gone right after any climb is entered',
  'the meal gives each named climber in the party 5 and nobody else anything',
  'skill ranks stay from 1 to the cap and progress stays under the need for the next rank',
  'skill ranks never go down',
  'nobody holds more than 3 passives or one twice',
  'there are never more than 5 reports',
  'no spare hand ever has a job, a refusal or is hurt',
  'refusals and hurts are spent only by a day turn',
  'a day turn adds one report for the new day',
  'the report lists every refusal that exists after the turn',
  'a day turn gives no levels',
  'new arrivals start with no job',
  'saveGame then loadGame gives back an equal state',
] as const;
type Rule = (typeof RULES)[number];

interface Tally {
  broken: Map<Rule, string[]>;
  seen: Record<string, number>;
}

function newTally(): Tally {
  return { broken: new Map(RULES.map((r) => [r, []])), seen: {} };
}

function check(prev: GameState, action: Action, next: GameState, where: string, t: Tally): void {
  const fail = (rule: Rule, text: string) => {
    const list = t.broken.get(rule)!;
    if (list.length < 3) list.push(`${where} ${JSON.stringify(action).slice(0, 160)}: ${text}`);
  };
  const seen = (what: string) => (t.seen[what] = (t.seen[what] ?? 0) + 1);
  const was = new Map(prev.roster.map((h) => [h.id, h]));
  const dayTurned = next.day !== prev.day;

  for (const h of next.roster) {
    if (!Number.isInteger(h.morale) || h.morale < 0 || h.morale > 100) fail('every mood is a whole number from 0 to 100', `${h.id} at ${h.morale}`);
    if (count(h, 'grief') > 1 || count(h, 'low') > 1) fail('nobody holds more than one grief and one low refusal', `${h.id} holds ${JSON.stringify(h.refusing)}`);
    for (const [id, rank] of Object.entries(h.skillRanks)) {
      if (!Number.isInteger(rank) || rank < 1 || rank > rankCap(next)) fail('skill ranks stay from 1 to the cap and progress stays under the need for the next rank', `${h.id} ${id} at rank ${rank}`);
    }
    for (const [id, progress] of Object.entries(h.skillProgress)) {
      const rank = h.skillRanks[id];
      if (rank === undefined || progress < 0 || progress >= daysToNextRank(rank)) fail('skill ranks stay from 1 to the cap and progress stays under the need for the next rank', `${h.id} ${id} at ${progress} with rank ${rank}`);
    }
    const passives = passivesOf(h);
    if (passives.length > 3 || new Set(passives).size !== passives.length) fail('nobody holds more than 3 passives or one twice', `${h.id} holds ${passives.join(', ')}`);
    if (!h.named && (h.job !== 'none' || h.refusing.length > 0 || h.hurt)) fail('no spare hand ever has a job, a refusal or is hurt', `${h.id} ${h.job} ${JSON.stringify(h.refusing)} ${h.hurt}`);
    const before = was.get(h.id);
    if (before) {
      for (const [id, rank] of Object.entries(before.skillRanks)) {
        if ((h.skillRanks[id] ?? 0) < rank) fail('skill ranks never go down', `${h.id} ${id} from ${rank} to ${h.skillRanks[id]}`);
      }
      if (!dayTurned) {
        if (count(h, 'grief') < count(before, 'grief') || count(h, 'low') < count(before, 'low')) fail('refusals and hurts are spent only by a day turn', `${h.id} from ${JSON.stringify(before.refusing)} to ${JSON.stringify(h.refusing)}`);
        // The recovery house mends a hurt too, for Grit, once a day.
        if (before.hurt && !h.hurt && action.type !== 'mend') fail('refusals and hurts are spent only by a day turn', `${h.id} mended without a day`);
        if (count(h, 'grief') > count(before, 'grief')) seen('grief made');
        if (count(h, 'low') > count(before, 'low')) seen('low made by a fall');
      }
      if (dayTurned && action.type === 'returnTo' && (h.level !== before.level || h.xp !== before.xp)) fail('a day turn gives no levels', `${h.id} level ${before.level} to ${h.level}`);
    } else if (h.job !== 'none') {
      fail('new arrivals start with no job', `${h.id} arrives as ${h.job}`);
    }
    if (h.hurt) seen('hurt');
  }

  if (next.climb) {
    for (const c of next.climb.heroes) {
      const h = next.roster.find((r) => r.id === c.id);
      if (h && (h.refusing.length > 0 || h.job === 'cook' || h.hurt)) fail('a refusing hero, the cook and a hurt hero never appear in a climb', `${h.id} ${h.job} ${JSON.stringify(h.refusing)} hurt ${h.hurt}`);
    }
  }
  if (action.type === 'enterClimb' && !prev.climb) {
    const members = action.setup.slots.filter((id) => id !== '').map((id) => was.get(id));
    if (members.some((h) => h && (h.refusing.length > 0 || h.hurt || h.job === 'cook'))) {
      seen('party turned away for a refusal');
      if (next !== prev) fail('a party with a refusing, hurt or cooking member is turned away whole', 'the party went in');
    }
    if (next.climb) {
      seen('climb entered');
      if (next.meal) fail('the meal is gone right after any climb is entered', 'meal is still true');
      if (prev.meal) seen('meal eaten');
      const going = new Set(next.climb.heroes.map((h) => h.id));
      for (const h of next.roster) {
        const b = was.get(h.id)!;
        const want = prev.meal && going.has(h.id) && b.named ? Math.min(100, b.morale + 5) : b.morale;
        if (h.morale !== want) fail('the meal gives each named climber in the party 5 and nobody else anything', `${h.id} from ${b.morale} to ${h.morale}, meal ${prev.meal}`);
      }
    }
  }

  if (next.day < prev.day || next.day > prev.day + 1) fail('the day never goes down and rises by at most 1 per action', `${prev.day} to ${next.day}`);

  const laterReturn = action.type === 'returnTo' && prev.phase === 'hall' && !prev.climb && !prev.lastResult && isDate(action.today) && prev.lastSeenDate !== null && action.today > prev.lastSeenDate;
  const concluded = action.type === 'climbConclude' && !!prev.climb?.done;
  const firstClear = concluded && !!next.lastResult?.outcome.firstClear;
  if (dayTurned !== (laterReturn || firstClear)) fail('the day turns only on a return on a later date or a first clear', `day ${prev.day} to ${next.day}`);
  if (laterReturn) seen('day turned by a return');
  if (firstClear) seen('first clear');

  if (action.type === 'returnTo') {
    // Changing "action.today <= state.lastSeenDate" to "<" in game.ts returnTo makes the same date turn a day and breaks this.
    if (prev.lastSeenDate !== null && isDate(action.today) && action.today <= prev.lastSeenDate) {
      seen(action.today === prev.lastSeenDate ? 'return on the same date' : 'return on an earlier date');
      // The same date changes nothing. An earlier one, in the Hall with no card waiting, moves the last seen date back and nothing else.
      const open = prev.phase === 'hall' && !prev.climb && !prev.lastResult;
      const follows = open && action.today < prev.lastSeenDate;
      // A free summon date ahead of the clock is pulled back to today on any visit to the open Hall. Nothing else may move.
      const pulledBack = open && prev.lastDailyPull !== null && prev.lastDailyPull > action.today;
      const ok =
        !open || (!follows && !pulledBack)
          ? next === prev
          : next.day === prev.day &&
            next.roster === prev.roster &&
            next.reports === prev.reports &&
            next.lastSeenDate === (follows ? action.today : prev.lastSeenDate) &&
            next.lastDailyPull === (pulledBack ? action.today : prev.lastDailyPull);
      if (!ok) fail('a return on the same date changes nothing, and one on an earlier date only follows the clock back', `${action.today} after ${prev.lastSeenDate}`);
    }
    if (prev.climb) {
      seen('return during a climb');
      if (next !== prev) fail('a return during a climb gives back the very same state', 'the state changed');
    }
  }

  if (concluded && next.lastResult) {
    const o = next.lastResult.outcome;
    const kind = o.firstClear ? (prev.climb!.setup.scout ? 'scout clear' : 'first clear') : !o.cleared ? (o.calledBack ? 'called back' : prev.climb!.setup.scout ? 'scout return' : 'failed') : 'repeat clear';
    seen('climb ' + kind);
    if (o.checks.some((k) => !k.survived && prev.roster.find((h) => h.id === k.id)?.named)) seen('named death on a floor');
    // A scout run that clears its floor on the way is a first clear in the code. That case is a question to the owner, tested on its own below.
    if (!o.firstClear && next.day !== prev.day) fail('a failed, called back, scout or repeat climb never changes the day', `${kind} moved the day`);
    if (prev.climb!.setup.scout && !o.cleared && next.day !== prev.day) fail('a failed, called back, scout or repeat climb never changes the day', 'scout run moved the day');
  }

  if (next.roster.filter((h) => h.job === 'cook').length > 1) fail('there is at most one cook', `${next.roster.filter((h) => h.job === 'cook').length} cooks`);
  // The training ground's level sets the places: three at level 1, one more for each level.
  if (next.roster.filter((h) => h.job === 'training').length > trackPlaces(next)) fail('there are at most three in training', `${next.roster.filter((h) => h.job === 'training').length} in training`);
  if (next.reports.length > UNREAD_CAP) fail('there are never more than 5 reports', `${next.reports.length} reports`);
  if (next.roster.some((h) => h.job === 'cook')) seen('a cook');
  if (next.roster.some((h) => h.job === 'training')) seen('someone in training');

  if (dayTurned) {
    const report = lastReport(next);
    if (!report || report.day !== next.day || report === lastReport(prev)) fail('a day turn adds one report for the new day', `report ${report?.day} on day ${next.day}`);
    else {
      const listed = (report.lines.find((l) => l.kind === 'refusing') as Extract<ReportLine, { kind: 'refusing' }> | undefined)?.ids ?? [];
      const holding = next.roster.filter((h) => h.named && h.refusing.length > 0).map((h) => h.id);
      if (JSON.stringify([...listed].sort()) !== JSON.stringify([...holding].sort())) fail('the report lists every refusal that exists after the turn', `listed ${listed} but ${holding} refuse`);
      for (const l of report.lines) seen('report line ' + l.kind);
      if (action.type === 'returnTo' && prev.roster.some((h) => h.named && h.refusing.length > 1) && next.roster.filter((h) => h.named).every((h) => h.refusing.length === 0)) seen('a stuck save freed');
    }
  }
  if (action.type === 'bind' && next !== prev) seen('binding');

  const loaded = loadGame(saveGame(next));
  const diff = loaded ? sameData(loaded, next) : 'loadGame gave null';
  if (diff) fail('saveGame then loadGame gives back an equal state', diff);
}

// ----- the runs ---------------------------------------------------------------------------

const GAMES = 160;
const ACTIONS = 250;

function playGame(seed: number, real: boolean, t: Tally | null): GameState {
  const dice = new Dice(seed * 7919 + (real ? 1 : 2));
  let s = real ? realStart(seed, dice) : handStart(seed, dice);
  for (let i = 0; i < ACTIONS; i++) {
    const action = randomAction(s, dice);
    const next = step(s, action);
    if (t) check(s, action, next, `${real ? 'real' : 'hand made'} game ${seed}, action ${i}:`, t);
    s = next;
  }
  return s;
}

let fuzzed: Tally | null = null;
function fuzz(): Tally {
  if (fuzzed) return fuzzed;
  const t = newTally();
  for (let seed = 1; seed <= GAMES; seed++) {
    playGame(seed, true, t);
    playGame(seed, false, t);
  }
  fuzzed = t;
  return t;
}

describe('a seeded random player, checked after every action', () => {
  // Each rule is its own test, so one broken rule does not hide another. The whole run is shared.
  for (const rule of RULES) {
    it(rule, () => {
      expect(fuzz().broken.get(rule)).toEqual([]);
    }, 240_000);
  }

  it('reaches the rare things it is meant to test, so the checks above are not empty', () => {
    const seen = fuzz().seen;
    for (const what of [
      'climb entered', 'first clear', 'climb failed', 'climb called back', 'climb scout return', 'climb repeat clear', 'named death on a floor',
      'day turned by a return', 'return on the same date', 'return on an earlier date', 'return during a climb',
      'grief made', 'low made by a fall', 'party turned away for a refusal', 'meal eaten', 'a cook', 'someone in training', 'hurt',
      'report line refusing', 'report line rested', 'report line idle', 'report line trained', 'report line rankUp', 'report line shown',
      'report line strained', 'report line meal', 'report line opened', 'binding', 'a stuck save freed',
    ]) {
      expect([what, seen[what] ?? 0]).not.toEqual([what, 0]);
    }
  }, 240_000);

  it('gives the same final state twice for the same seed and the same actions', () => {
    for (const seed of [3, 17, 41, 77, 120]) {
      for (const real of [true, false]) {
        const a = playGame(seed, real, null);
        const b = playGame(seed, real, null);
        expect(sameData(a, b)).toBeNull();
        expect(saveGame(a)).toBe(saveGame(b));
      }
    }
  }, 240_000);
});

// ----- the order of events at a day turn ----------------------------------------------------

/** A named hero with nothing to do but rest. */
const rester = (id: string, extra: Partial<HeroState> = {}) => makeHero(id, 'back', 1, { job: 'rest', ...extra });
const weakling = (id: string) => makeHero(id, 'front', 1, { stats: { strength: 1, intelligence: 1, stamina: 1, agility: 1 } });

/**
 * Two giants and one weak hero clear floor 1 for the first time, and the weak one dies.
 * The roster and bonds are given by the test. Seeds are tried until it happens.
 */
function clearWithADeath(extra: HeroState[], bonds: Record<string, number>, giantMood = 70): { before: GameState; after: GameState } {
  for (let seed = 1; seed < 600; seed++) {
    const roster = [giant('ana', 'front'), weakling('weak'), giant('cy', 'back'), ...extra].map((h) => (h.id === 'ana' || h.id === 'cy' ? { ...h, morale: giantMood } : h));
    const before = hall(roster, seed, { pairBonds: bonds });
    const after = runClimb(before, setupOf(1, ['ana', 'weak', 'cy'], 'ana'));
    if (after.lastResult!.outcome.firstClear && after.ossuary.length === 1 && after.ossuary[0].id === 'weak') return { before, after };
  }
  throw new Error('no seed gives a first clear with the weak hero dead');
}

describe('refusals made in the same action as a first clear', () => {
  it('a grief caused by the clear survives the day that the clear turns', () => {
    // Step 1 spends only refusals held before the action. If passDay dropped the first refusal of everyone
    // who holds one now (the "was?.refusing[0]" match in island.ts passDay), this grief would vanish.
    const { after } = clearWithADeath([rester('home')], { [pairKey('home', 'weak')]: 1 });
    expect(after.day).toBe(2);
    expect(hero(after, 'home').refusing).toEqual([{ why: 'grief', over: 'Weak' }]);
    expect(line(after, 'refusing')!.ids).toEqual(['home']);
  });

  it('a low refusal from a fall in the clear survives the day that the clear turns', () => {
    // The giants come back at 22, lose 15 for the death and gain at most 5 as the best: under the line.
    // Breaking the prior match in passDay step 1, or skipping withLowMood before passDay in game.ts climbConclude
    // and relying on step 6 alone, is caught by the exact list below.
    const { after } = clearWithADeath([rester('home')], {}, 22);
    for (const id of ['ana', 'cy']) {
      expect(hero(after, id).morale).toBeLessThan(20);
      expect(hero(after, id).refusing).toEqual([{ why: 'low' }]);
    }
    expect([...line(after, 'refusing')!.ids].sort()).toEqual(['ana', 'cy']);
  });

  it('a refusal already held before the clear is spent by its day, while a new one made by the clear stays', () => {
    // Home held a low refusal from before and is back over the line by resting. The clear kills a friend.
    const { after } = clearWithADeath([rester('home', { morale: 30, refusing: [{ why: 'low' }] })], { [pairKey('home', 'weak')]: 1 });
    expect(hero(after, 'home').morale).toBe(38);
    expect(hero(after, 'home').refusing).toEqual([{ why: 'grief', over: 'Weak' }]);
  });

  it('a second grief merged into one already waiting adds no time: the day of the clear still spends it', () => {
    // Spec 5: a second grief adds the name to "over" and does not add time. Spec 1 step 1: everyone already
    // refusing before the action drops their oldest refusal. So the merged grief is spent by this same day.
    const { after } = clearWithADeath([rester('home', { refusing: [{ why: 'grief', over: 'Someone' }] })], { [pairKey('home', 'weak')]: 1 });
    expect(after.day).toBe(2);
    expect(hero(after, 'home').refusing).toEqual([]);
  });
});

describe('the low mood refusal', () => {
  it('comes back each day while the mood stays under 20, and stops on the day it is over', () => {
    // Removing step 6 in passDay (the LOW_MOOD map after the roster loop) makes day one come back empty.
    let s = hall([rester('ana', { morale: 5, refusing: [{ why: 'low' }] }), wall('bo')], 1, { lastSeenDate: BASE_DATE });
    s = away(s);
    expect(hero(s, 'ana').morale).toBe(13);
    expect(hero(s, 'ana').refusing).toEqual([{ why: 'low' }]);
    expect(line(s, 'refusing')!.ids).toEqual(['ana']);
    s = away(s);
    expect(hero(s, 'ana').morale).toBe(21);
    expect(hero(s, 'ana').refusing).toEqual([]);
    expect(line(s, 'refusing')).toBeUndefined();
  });

  it('comes back on a first clear day too, once and not twice', () => {
    const roster = [giant('ana'), giant('bo'), giant('cy', 'back'), makeHero('home', 'back', 1, { morale: 5, refusing: [{ why: 'low' }] })];
    const won = runClimb(hall(roster, 4), setupOf(1, ['ana', 'bo', 'cy'], 'ana'));
    expect(won.lastResult!.outcome.firstClear).toBe(true);
    expect(hero(won, 'home').morale).toBe(3);
    expect(hero(won, 'home').refusing).toEqual([{ why: 'low' }]);
    expect(line(won, 'refusing')!.ids).toEqual(['home']);
  });

  it('comes to a hero who is under 20 at the turn even if they did not fall across the line', () => {
    const s = away(hall([makeHero('ana', 'front', 1, { morale: 12, job: 'rest' }), wall('bo')], 1, { lastSeenDate: BASE_DATE }));
    expect(hero(s, 'ana').morale).toBe(20);
    expect(hero(s, 'ana').refusing).toEqual([]);
    const t = away(hall([makeHero('ana', 'front', 1, { morale: 12 }), wall('bo')], 1, { lastSeenDate: BASE_DATE }));
    expect(hero(t, 'ana').morale).toBe(10);
    expect(hero(t, 'ana').refusing).toEqual([{ why: 'low' }]);
  });
});

describe('the away day and a save where nobody can lead', () => {
  it('frees everyone when, after the day, nobody named could lead', () => {
    const stuck = hall([
      makeHero('ana', 'front', 1, { morale: 2, refusing: [{ why: 'grief', over: 'Someone' }, { why: 'low' }] }),
      makeHero('bo', 'back', 1, { morale: 2, refusing: [{ why: 'low' }, { why: 'grief', over: 'Someone' }] }),
      makeHero('spare-0001', 'front', 1, { named: false, climber: false }),
    ], 1, { lastSeenDate: BASE_DATE });
    const freed = away(stuck);
    expect(freed.roster.map((h) => h.refusing)).toEqual([[], [], []]);
    // The report is built last, so it lists no refusals at all.
    expect(line(freed, 'refusing')).toBeUndefined();
  });

  it('judges who could lead after the day has spent the old refusals, not before', () => {
    // Ana's only refusal is spent by this day, so she can lead afterwards. Bo keeps his low one.
    // If step 8 looked at the roster before step 1 (prior, or before the refusal drop), both would be freed.
    const s = away(hall([
      makeHero('ana', 'front', 1, { morale: 70, refusing: [{ why: 'grief', over: 'Someone' }] }),
      makeHero('bo', 'back', 1, { morale: 2, refusing: [{ why: 'grief', over: 'Someone' }, { why: 'low' }] }),
    ], 1, { lastSeenDate: BASE_DATE }));
    expect(hero(s, 'ana').refusing).toEqual([]);
    expect(hero(s, 'bo').refusing).toEqual([{ why: 'low' }]);
    expect(line(s, 'refusing')!.ids).toEqual(['bo']);
  });

  it('a refusal made by the day itself costs that day, even when it leaves nobody to lead', () => {
    // Ana could lead before the day. Idling takes her from 21 to 19, so the day gives her a refusal. Bo was already out.
    // Nobody can lead now, but somebody could before, so this is not yet a stuck save: the day's own refusal stands.
    const s = away(hall([
      makeHero('ana', 'front', 1, { morale: 21 }),
      makeHero('bo', 'back', 1, { morale: 5, refusing: [{ why: 'low' }] }),
    ], 1, { lastSeenDate: BASE_DATE }));
    expect(hero(s, 'ana').morale).toBe(19);
    // Kill line: without the "nobody could lead before" test in passDay, both would be freed at once and low mood would never bite a small roster.
    expect(hero(s, 'ana').refusing).toEqual([{ why: 'low' }]);
    expect(hero(s, 'bo').refusing).toEqual([{ why: 'low' }]);
    expect(line(s, 'refusing')!.ids).toEqual(['ana', 'bo']);
  });

  it('a save where nobody could lead for a day is freed by the next one, and stays free', () => {
    const stuck = away(hall([
      makeHero('ana', 'front', 1, { morale: 21 }),
      makeHero('bo', 'back', 1, { morale: 5, refusing: [{ why: 'low' }] }),
    ], 1, { lastSeenDate: BASE_DATE }));
    const freed = away(stuck);
    // Time alone has opened the save: the worn down come up to the line, so the screen's "once Mood is 20 or more" stays true.
    expect(freed.roster.map((h) => h.morale)).toEqual([20, 20]);
    expect(freed.roster.map((h) => h.refusing)).toEqual([[], []]);
    // The report is built last, so it lists no refusal, and nothing after the day brings one back.
    expect(line(freed, 'refusing')).toBeUndefined();
  });

  it('does not wipe a strain made that very day, even when the only other hero is refusing', () => {
    let found = false;
    for (let seed = 1; seed < 400 && !found; seed++) {
      const roster = [
        makeHero('tobin', 'front', 1, { job: 'training', push: true, skillRanks: { tobin_set_wedge: 1 } }),
        makeHero('bo', 'back', 1, { morale: 2, refusing: [{ why: 'low' }] }),
      ];
      const s = away(hall(roster, seed, { highestFloor: 2, lastSeenDate: BASE_DATE }));
      if (!line(s, 'strained')) continue;
      found = true;
      // Tobin could lead before the day. Kill line: the old rule cleared his strain at once, so pushing a last fit hero cost nothing.
      expect(hero(s, 'tobin').hurt).toBe(true);
      expect(hero(s, 'bo').refusing).toEqual([{ why: 'low' }]);
      expect(line(s, 'mended')).toBeUndefined();
      // The strain mends with the next day, as any strain does.
      expect(hero(away(s), 'tobin').hurt).toBe(false);
    }
    expect(found).toBe(true);
  });

  it('counts 5 Stress as unable to lead, but never clears Stress itself', () => {
    // Nobody refusing or hurt: there is nothing to free, and Stress stays.
    const calm = away(hall([makeHero('ana', 'front', 1, { fracture: 5, job: 'rest' }), makeHero('bo', 'back', 1, { fracture: 5, job: 'rest' })], 1, { lastSeenDate: BASE_DATE }));
    expect(calm.roster.map((h) => [h.fracture, h.refusing.length])).toEqual([[5, 0], [5, 0]]);
    // Ana is at 5 Stress. Bo is still under the line after his rest, so the day gives him a low refusal.
    // He could lead before it, so that refusal stands for the day.
    const s = away(hall([makeHero('ana', 'front', 1, { fracture: 5 }), makeHero('bo', 'back', 1, { morale: 2, job: 'rest' })], 1, { lastSeenDate: BASE_DATE }));
    expect(hero(s, 'bo').morale).toBe(10);
    expect(hero(s, 'bo').refusing).toEqual([{ why: 'low' }]);
    // The next day nobody could lead before and nobody could after, so Bo comes up to the line. Ana's Stress is not mended.
    const next = away(s);
    expect(hero(next, 'bo').morale).toBe(20);
    expect(hero(next, 'bo').refusing).toEqual([]);
    expect(hero(next, 'ana').fracture).toBe(5);
  });

  it('a first clear day never frees, even when nobody could lead after it', () => {
    // Ana is tied to the weak one, so the clear leaves her grieving. Home is under the line. Nobody can lead,
    // and still the clear day frees nobody. Dropping the "cause === 'away'" test in passDay step 8 breaks this.
    const { after } = clearWithADeath([makeHero('home', 'back', 1, { morale: 2, refusing: [{ why: 'low' }] })], { [pairKey('ana', 'weak')]: 1, [pairKey('cy', 'weak')]: 1 });
    expect(after.roster.filter((h) => h.named).every((h) => !isFit(h))).toBe(true);
    expect(hero(after, 'ana').refusing).toContainEqual({ why: 'grief', over: 'Weak' });
    expect(hero(after, 'home').refusing).toEqual([{ why: 'low' }]);
    // The next day away is free to do what the clear day did not.
    const next = away(step(after, { type: 'clearResult' }));
    expect(next.roster.filter((h) => h.named).some(isFit)).toBe(true);
  });
});

describe('the hall report lists every refusal after the turn', () => {
  it('lists griefs and lows made by the clear and lows made by the day, and nobody who is free', () => {
    // Computing the refusing line from the roster before the turn (state.roster in passDay) breaks this.
    const { after } = clearWithADeath([
      rester('home'),
      makeHero('idle', 'back', 1, { morale: 21 }),
      rester('free', { morale: 60, refusing: [{ why: 'low' }] }),
    ], { [pairKey('home', 'weak')]: 1 });
    expect(hero(after, 'idle').refusing).toEqual([{ why: 'low' }]);
    expect(hero(after, 'free').refusing).toEqual([]);
    expect([...line(after, 'refusing')!.ids].sort()).toEqual(['home', 'idle']);
    expect(lastReport(after)).toMatchObject({ day: 2, cause: 'clear' });
  });
});

describe('hurt, rest and being left down at the turn', () => {
  /** Tobin, a trainee whose skill is already at rank 2, pushed until he strains. */
  function strained(): GameState {
    for (let seed = 1; seed < 400; seed++) {
      const roster = [makeHero('tobin', 'front', 1, { climber: false, job: 'training', push: true, skillRanks: { tobin_set_wedge: 2 } }), wall('bo')];
      const s = away(hall(roster, seed, { highestFloor: 2, lastSeenDate: BASE_DATE }));
      if (hero(s, 'tobin').hurt) return s;
    }
    throw new Error('no seed strains Tobin');
  }

  it('a strained trainee is still left down that day, and the day that mends him is lost but still costs', () => {
    const s = strained();
    // Strain 5, left down 2.
    expect(hero(s, 'tobin').morale).toBe(63);
    const mended = away(s);
    expect(hero(mended, 'tobin').hurt).toBe(false);
    expect(hero(mended, 'tobin').skillProgress).toEqual({});
    expect(hero(mended, 'tobin').morale).toBe(61);
    expect(line(mended, 'leftDown')!.ids).toEqual(['tobin']);
  });

  it('says in the report that a hurt has cleared', () => {
    // Spec 8 lists "hurt cleared" among the kinds of line.
    const mended = away(strained());
    const said = lastReport(mended).lines.some((l) => /hurt|mend/i.test(l.kind) && JSON.stringify(l).includes('tobin'));
    expect(said).toBe(true);
  });

  it('a hero who climbed earlier that day neither rests nor idles at the turn, and is free again after it', () => {
    // A call home after one round is not a clear, so no day turns, but they did climb.
    const s0 = hall([wall('ana', 'front'), rester('bo'), makeHero('cy', 'back')], 3, { lastSeenDate: BASE_DATE });
    const s1 = play(s0, [{ type: 'setJob', id: 'ana', job: 'rest' }, { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') }, { type: 'climbRound' }, { type: 'climbRound', order: { type: 'retreat' } }, { type: 'climbConclude' }, { type: 'clearResult' }]);
    expect(s1.day).toBe(1);
    expect(hero(s1, 'ana')).toMatchObject({ climbed: true, morale: 65 });
    const d1 = away(s1);
    expect(hero(d1, 'ana')).toMatchObject({ climbed: false, morale: 65 });
    expect(line(d1, 'rested')!.ids).toEqual(['bo']);
    expect(line(d1, 'idle')!.ids).toEqual(['cy']);
    const d2 = away(d1);
    expect(hero(d2, 'ana').morale).toBe(73);
  });

  it('the meal is made at any turn with a cook, a clear turn included, and not without one', () => {
    const roster = [giant('ana'), giant('bo'), giant('cy', 'back'), rester('cook')];
    const s0 = step(hall(roster, 4, { highestFloor: 4 }), { type: 'setJob', id: 'cook', job: 'cook' });
    const won = runClimb(s0, setupOf(5, ['ana', 'bo', 'cy'], 'ana'));
    expect(won.lastResult!.outcome.firstClear).toBe(true);
    expect(won.meal).toBe(true);
    expect(line(won, 'meal')).toEqual({ kind: 'meal' });
    // A meal left over with nobody in the kitchen is gone at the turn.
    const leftover = away(hall([wall('ana')], 1, { meal: true, lastSeenDate: BASE_DATE }));
    expect(leftover.meal).toBe(false);
  });

  it('a meal is thrown away when its cook is bound', () => {
    // A meal belongs to the cook who made it. Kill line: if bind() left meal alone, a dead cook's supper would still be served.
    const s0 = step(hall([wall('ana'), wall('host'), rester('cook')], 1, { highestFloor: 4, lastSeenDate: BASE_DATE }), { type: 'setJob', id: 'cook', job: 'cook' });
    const ready = away(s0);
    expect(ready.meal).toBe(true);
    const bound = step(ready, { type: 'bind', hostId: 'host', donorIds: ['cook'] });
    expect(bound.roster.some((h) => h.job === 'cook')).toBe(false);
    expect(bound.meal).toBe(false);
    expect(away(bound).meal).toBe(false);
    // Binding somebody else leaves the cook's meal alone.
    const other = step(ready, { type: 'bind', hostId: 'host', donorIds: ['ana'] });
    expect(other.meal).toBe(true);
  });
});

describe('the day itself', () => {
  it('a scout run that clears its floor on the way turns the day as a first clear (the code\'s reading)', () => {
    // Spec 1 says scout runs never turn a day, and also that the first clear of a floor does. The code takes the clear.
    let found = false;
    for (let seed = 1; seed < 300 && !found; seed++) {
      const roster = [giant('ana'), giant('bo'), giant('cy', 'back'), giant('dee', 'back'), giant('eli', 'back')];
      const s = runClimb(hall(roster, seed), setupOf(1, ['ana', 'bo', 'cy', 'dee', 'eli'], 'ana', { scout: true }));
      if (!s.lastResult!.outcome.cleared) continue;
      found = true;
      expect(s.lastResult!.outcome.firstClear).toBe(true);
      expect(s.day).toBe(2);
    }
    expect(found).toBe(true);
  });

  it('many days away still turn one day, and a return during a climb changes nothing', () => {
    const s0 = hall([wall('ana'), rester('bo')], 1, { lastSeenDate: BASE_DATE });
    const s1 = step(s0, { type: 'returnTo', today: '2031-06-30' });
    expect(s1.day).toBe(2);
    expect(s1.reports).toHaveLength(1);
    const climbing = step(s1, { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') });
    expect(step(climbing, { type: 'returnTo', today: '2031-07-01' })).toBe(climbing);
    expect(step(climbing, { type: 'returnTo', today: '2031-06-30' })).toBe(climbing);
  });
});
