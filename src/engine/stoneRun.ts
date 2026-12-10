// The stone run: the daily door that brings stones home. Not a fight: a short log from pure functions with lots
// of its own. It never draws from the game's dice, nobody dies on it, and it pays no Grit.

import { isFit } from './bonds';
import type { DayCause, DayTurn } from './dayHook';
import { FLOORS, floorByNumber } from './floors';
import { runEase } from './hallmarks';
import { lot } from './lots';
import { OPENS } from './opens';
import { gainProgress, rankCap } from './progress';
import type { Action, GameState, HeroState, RunState, Stone } from './types';

/** The floor whose first clear opens the door. */
export const RUN_FLOOR = OPENS.run;

/** Every number of the stone run, in one place for the tuner. Chances are in points of 100. */
export const RUN = {
  /** The chance for each to be hurt going out, for a hero at the line in a party of two. */
  outHurt: 5,
  /** The chance for each still standing to be hurt when they keep going. */
  onHurt: 30,
  /** Points off the hurt chance for each level a hero is above the line, and on for each level under. */
  hurtPerLevel: 3,
  /** Points off the hurt chance for each hero in a party of three. */
  trioEase: 4,
  /** Points on the hurt chance for a hero who goes alone. */
  aloneRisk: 6,
  hurtMin: 2,
  hurtMax: 60,
  /** The chance of a second stone, with the best one standing at the line. */
  second: 50,
  /** Points on the second stone chance for each level the best one standing is above the line, and off for each under. */
  secondPerLevel: 4,
  secondMin: 20,
  secondMax: 80,
  /** Day turns a hurt from a run lasts. */
  hurtDays: 2,
  /** Skill progress for each one still standing after going out. */
  progress: 1,
  /** The most in a party. */
  partyMax: 3,
} as const;

/** The stone of each island day, in turn. */
export const RUN_STONES: readonly Stone[] = ['ember', 'tide', 'gale'];

/** The stone of this island day. */
export function stoneOfDay(day: number): Stone {
  return RUN_STONES[((day % 3) + 3) % 3];
}

/**
 * The log lines of a run, in the people's plain words. "{name}" is one hero, "{names}" the party.
 * A line said of the party has a form for one and a form for more, so the grammar holds for a hero alone.
 */
export const RUN_LINES = {
  goOut: { one: '{name} goes out.', many: '{names} go out.' },
  hurt: '{name} is hurt and is carried home.',
  found: {
    ember: { one: '{name} has an ember stone.', many: 'They have an ember stone.' },
    tide: { one: '{name} has a tide stone.', many: 'They have a tide stone.' },
    gale: { one: '{name} has a gale stone.', many: 'They have a gale stone.' },
  },
  learns: '{name} learns something on the way.',
  keepOn: { one: '{name} keeps going.', many: 'They keep going.' },
  second: { one: '{name} finds a second one.', many: 'They find a second one.' },
  nothing: { one: '{name} finds nothing more.', many: 'They find nothing more.' },
  home: { one: '{name} comes home.', many: 'They come home.' },
  noneLeft: { one: 'Nobody is left standing. {name} comes home with nothing.', many: 'Nobody is left standing. They are carried home with nothing.' },
  keptOne: { one: 'Nobody is left standing. The stone comes home with {name}.', many: 'Nobody is left standing. The stone comes home with them.' },
};

type Both = { one: string; many: string };

/** Names joined as they are said: "Ana", "Ana and Bo", "Ana, Bo and Cy". */
function said(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

/** A party line for these heroes: the form for one names them, the form for more names them all. */
function partyLine(line: Both, names: string[]): string {
  return (names.length === 1 ? line.one : line.many).split('{names}').join(said(names)).split('{name}').join(names[0] ?? '');
}

const heroLine = (line: string, name: string) => line.split('{name}').join(name);

/** The level line the run is measured against: that of the highest cleared floor. */
export function runLine(state: GameState): number {
  const floor = floorByNumber(state.highestFloor) ?? (state.highestFloor > 0 ? FLOORS[FLOORS.length - 1] : FLOORS[0]);
  return floor.levelLine;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * One hero's chance to be hurt, in points of 100, for a part of the run, in this party as it was picked. A hallmark
 * that eases the run helps only while its holder stands: `standing` names those still on their feet, the whole
 * party unless given.
 */
export function hurtChance(state: GameState, hero: HeroState, party: string[], part: 1 | 2, standing: string[] = party): number {
  const base = part === 1 ? RUN.outHurt : RUN.onHurt;
  const levels = hero.level - runLine(state);
  const size = party.length >= 3 ? -RUN.trioEase : party.length === 1 ? RUN.aloneRisk : 0;
  return clamp(base - RUN.hurtPerLevel * levels + size - runEase(state, standing), RUN.hurtMin, RUN.hurtMax);
}

/** The chance of a second stone, in points of 100, from the best one still standing. */
export function secondChance(state: GameState, standing: HeroState[]): number {
  if (standing.length === 0) return 0;
  const best = Math.max(...standing.map((h) => h.level));
  return clamp(RUN.second + RUN.secondPerLevel * (best - runLine(state)), RUN.secondMin, RUN.secondMax);
}

/** What the run screen shows before a press: each one's chance for both parts, and the second stone chance. */
export interface RunChances {
  heroes: { id: string; out: number; on: number }[];
  second: number;
}

/** The chances for this party, as if everyone were still standing at the choice. Ids that are nobody are left out. */
export function runChances(state: GameState, ids: string[]): RunChances {
  const party = ids.map((id) => state.roster.find((h) => h.id === id)).filter((h): h is HeroState => !!h);
  return {
    heroes: party.map((h) => ({ id: h.id, out: hurtChance(state, h, ids, 1), on: hurtChance(state, h, ids, 2) })),
    second: secondChance(state, party),
  };
}

/** Those of an open run who are still on their feet, in party order. */
export function standingOf(state: GameState, run: RunState): HeroState[] {
  return run.party
    .filter((id) => !run.hurt.includes(id))
    .map((id) => state.roster.find((h) => h.id === id))
    .filter((h): h is HeroState => !!h);
}

/** Can this hero go on a run today? Named, fit, and not the cook. Trainees may go. */
export function canRun(hero: HeroState): boolean {
  return hero.named && isFit(hero) && hero.job !== 'cook';
}

/** Why no run can start now, as a code the screen turns into words. Null means one can. */
export type RunRefusal = 'shut' | 'spent' | 'busy' | 'party' | 'unfit';

/** Why this party cannot set out, or null if it can. */
export function runRefusal(state: GameState, ids: string[]): RunRefusal | null {
  if (state.phase !== 'hall' || state.highestFloor < RUN_FLOOR) return 'shut';
  if (state.runDay === state.day) return 'spent';
  if (state.run || state.climb || state.lastResult || state.temperCard) return 'busy';
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > RUN.partyMax || new Set(ids).size !== ids.length) return 'party';
  for (const id of ids) {
    const hero = state.roster.find((h) => h.id === id);
    if (!hero || !canRun(hero)) return 'unfit';
  }
  return null;
}

/** True when nothing but the party stands in the way of a run today. */
export function runOpenToday(state: GameState): boolean {
  const why = runRefusal(state, []);
  return why === 'party';
}

/** Is this draw a hurt? The lot is keyed on the day, the part and the place in the party, never on who went. */
const drawnHurt = (state: GameState, day: number, part: 1 | 2, place: number, chance: number) => lot(state.salt, 'run', day, part, place) * 100 < chance;

/** Hurts these heroes on the spot, for the days a run hurt lasts. */
function withHurts(state: GameState, ids: string[], day: number): GameState {
  if (ids.length === 0) return state;
  const hit = new Set(ids);
  return { ...state, roster: state.roster.map((h) => (hit.has(h.id) ? { ...h, hurt: true, hurtUntil: day + RUN.hurtDays } : h)) };
}

/** Closes the run's last part: it is done, and the stones in hand are paid at once, so nothing is lost if the page closes. */
function finish(state: GameState, run: RunState): GameState {
  const done: RunState = { ...run, done: true };
  return { ...state, run: done, stones: { ...state.stones, [run.stone]: state.stones[run.stone] + run.stones } };
}

function start(state: GameState, ids: string[]): GameState {
  if (runRefusal(state, ids)) return state;
  const day = state.day;
  const stone = stoneOfDay(day);
  const names = (list: string[]) => list.map((id) => state.roster.find((h) => h.id === id)!.name);
  const going = new Set(ids);

  // Everyone who went counts as having climbed: no rest and no training at the next day turn.
  let s: GameState = { ...state, runDay: day, roster: state.roster.map((h) => (going.has(h.id) ? { ...h, climbed: true } : h)) };
  const lines = [partyLine(RUN_LINES.goOut, names(ids))];

  const hurt = ids.filter((id, place) => drawnHurt(state, day, 1, place, hurtChance(state, s.roster.find((h) => h.id === id)!, ids, 1)));
  for (const id of hurt) lines.push(heroLine(RUN_LINES.hurt, names([id])[0]));
  s = withHurts(s, hurt, day);

  const standing = ids.filter((id) => !hurt.includes(id));
  const run: RunState = { day, stone, party: [...ids], part: 1, hurt, stones: 0, grew: [], lines, done: false };
  if (standing.length === 0) {
    lines.push(partyLine(RUN_LINES.noneLeft, names(ids)));
    return finish(s, run);
  }

  run.stones = 1;
  lines.push(partyLine(RUN_LINES.found[stone], names(standing)));
  const cap = rankCap(s);
  for (const id of standing) {
    const hero = s.roster.find((h) => h.id === id)!;
    const paid = gainProgress(hero, RUN.progress, cap);
    if (!paid.skillId) continue;
    s = { ...s, roster: s.roster.map((h) => (h.id === id ? paid.hero : h)) };
    run.grew.push(paid.rank !== undefined ? { id, skillId: paid.skillId, rank: paid.rank } : { id, skillId: paid.skillId });
    lines.push(heroLine(RUN_LINES.learns, hero.name));
  }
  return { ...s, run };
}

function keepGoing(state: GameState): GameState {
  const run = state.run;
  if (!run || run.done || run.part !== 1) return state;
  const before = standingOf(state, run);
  if (before.length === 0) return state;
  // The chance of a second stone is the one the screen showed at the choice: from those standing then.
  const second = secondChance(state, before);
  const lines = [...run.lines, partyLine(RUN_LINES.keepOn, before.map((h) => h.name))];
  const up = before.map((h) => h.id);
  const hurt = before.filter((h) => drawnHurt(state, run.day, 2, run.party.indexOf(h.id), hurtChance(state, h, run.party, 2, up)));
  for (const h of hurt) lines.push(heroLine(RUN_LINES.hurt, h.name));
  const s = withHurts(state, hurt.map((h) => h.id), run.day);
  const after = before.filter((h) => !hurt.includes(h));
  let stones = run.stones;
  if (after.length === 0) {
    lines.push(partyLine(RUN_LINES.keptOne, before.map((h) => h.name)));
  } else if (lot(state.salt, 'run2', run.day) * 100 < second) {
    stones += 1;
    lines.push(partyLine(RUN_LINES.second, after.map((h) => h.name)));
    lines.push(partyLine(RUN_LINES.home, after.map((h) => h.name)));
  } else {
    lines.push(partyLine(RUN_LINES.nothing, after.map((h) => h.name)));
    lines.push(partyLine(RUN_LINES.home, after.map((h) => h.name)));
  }
  return finish(s, { ...run, part: 2, hurt: [...run.hurt, ...hurt.map((h) => h.id)], stones, lines });
}

function comeHome(state: GameState): GameState {
  const run = state.run;
  if (!run) return state;
  // The card is closed. The stones were paid when the run was done.
  if (run.done) return { ...state, run: null };
  const standing = standingOf(state, run);
  return finish(state, { ...run, lines: [...run.lines, partyLine(RUN_LINES.home, standing.map((h) => h.name))] });
}

/** Handles the actions 'runStart', 'runOn' and 'runHome'. */
export function runAct(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'runStart':
      return start(state, action.ids);
    case 'runOn':
      return keepGoing(state);
    case 'runHome':
      return comeHome(state);
    default:
      return state;
  }
}

const STONES: readonly Stone[] = RUN_STONES;
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

/** Is this a run the rules could carry on with: every field in its shape, and a party of one to three who live here? */
function runSound(game: GameState, v: unknown): v is RunState {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const r = v as Partial<RunState>;
  const living = new Set(game.roster.map((h) => h.id));
  return (
    isCount(r.day) &&
    STONES.includes(r.stone as Stone) &&
    isIds(r.party) && r.party.length >= 1 && r.party.length <= RUN.partyMax && r.party.every((id) => living.has(id)) &&
    new Set(r.party).size === r.party.length &&
    (r.part === 1 || r.part === 2) &&
    isIds(r.hurt) && r.hurt.every((id) => r.party!.includes(id)) &&
    isCount(r.stones) &&
    Array.isArray(r.grew) && r.grew.every((g) => !!g && typeof g.id === 'string' && typeof g.skillId === 'string' && (g.rank === undefined || isCount(g.rank))) &&
    isIds(r.lines) &&
    typeof r.done === 'boolean'
  );
}

/** A loaded game with its run kept only if it is sound, and null otherwise. */
export function repairRun(game: GameState): GameState {
  const run = runSound(game, game.run) ? game.run : null;
  return run === game.run ? game : { ...game, run };
}

/** What the run does when a day turns: says once that the door is open, on the clear that opens it. */
export function runOnDay(state: GameState, prior: GameState, cause: DayCause): DayTurn {
  const opens = cause === 'clear' && prior.highestFloor < RUN_FLOOR && state.highestFloor >= RUN_FLOOR;
  return { state, lines: opens ? [{ kind: 'opens', what: 'run' }] : [] };
}
