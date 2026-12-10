// The balance probe of the real party: the people a new game really gives. Each seed plays a first session by
// rule (begin, pick Hesper, Tobin or Mave by the seed, ten pulls on the standard call, turn the offer down, give
// bunks by star until they are full), levels every named hero to the level asked for with the engine's own seeded
// experience rule, and sends a party up one floor on the steady tactic with skip, going on at every pause.
//
// The party of five: two front (one on a narrow floor), the medic, then the rest by star. The party of three: one
// front, the medic, the best other. A session with no front hero is left out and counted. With focus set the party
// gives a Focus on the keeper at every charge warning, while orders last.
//
// This file reads the real cast. A test that uses it must not mock the roster.

import { ENEMIES, floorByNumber } from '../src/engine/floors';
import { climberBunks, newGame, step } from '../src/engine/game';
import { gainXp, xpToNext } from '../src/engine/leveling';
import { seedRng } from '../src/engine/rng';
import type { ClimbSetup, ClimbState, GameState, HeroState } from '../src/engine/types';

const FIRST = ['hesper', 'tobin', 'mave'];

/** A first session up to the Hall, with as many climbers as there are bunks, by star. */
export function firstSession(seed: number): GameState {
  let s = newGame(seed);
  s = step(s, { type: 'begin' });
  s = step(s, { type: 'pickTutorial', id: FIRST[seed % FIRST.length] });
  s = step(s, { type: 'pull', banner: 'standard', count: 10 });
  s = step(s, { type: 'answerOffer', accept: false });
  for (const h of [...s.roster].filter((x) => x.named && !x.climber).sort((a, b) => b.star - a.star)) {
    const b = climberBunks(s);
    if (b.used >= b.total) break;
    s = step(s, { type: 'setClimber', id: h.id, climber: true });
  }
  return s;
}

/** The experience this hero needs to go from level 1 to this level, by the hero's own birth star. */
function xpFor(h: HeroState, level: number): number {
  let x = 0;
  for (let l = 1; l < level; l++) x += xpToNext(l, h.birthStar);
  return x;
}

/** Every named hero levelled to this level with the engine's own rule and dice. */
export function levelled(s: GameState, level: number, seed: number): GameState {
  return { ...s, roster: s.roster.map((h, k) => (h.named && level > h.level ? gainXp(h, xpFor(h, level) - h.xp, seedRng(seed * 7 + k))[0] : h)) };
}

export type RealParty = 'five' | 'three';

/** The real party for this floor, or null when the session has no front hero. */
export function realParty(s: GameState, floor: number, size: RealParty): ClimbSetup | null {
  const room = floorByNumber(floor)!.rule === 'narrow' || size === 'three' ? 1 : 2;
  const n = size === 'three' ? 3 : 5;
  const c = s.roster.filter((h) => h.named && h.climber).sort((a, b) => b.star - a.star);
  const fronts = c.filter((h) => h.role === 'front').slice(0, room);
  if (fronts.length === 0) return null;
  const medic = c.find((h) => h.role === 'medic');
  const rest = c.filter((h) => !fronts.includes(h) && h !== medic);
  const back = [...(medic ? [medic] : []), ...rest].slice(0, n - fronts.length);
  const slots = [fronts[0]?.id ?? '', fronts[1]?.id ?? '', back[0]?.id ?? '', back[1]?.id ?? '', back[2]?.id ?? ''] as ClimbSetup['slots'];
  return { floor, slots, leader: fronts[0].id, tactic: 'steady', scout: false };
}

function keeperKey(c: ClimbState): string | null {
  const e = c.enemies.find((x) => x.alive && !!ENEMIES[x.key.split('_')[0]]?.charge);
  return e ? e.key : null;
}

/** The largest share of full health that each charge in this log took from one hero. */
function chargeShares(c: ClimbState): number[] {
  const out: number[] = [];
  const lands = new Set(Object.values(ENEMIES).flatMap((d) => (d.charge ? [d.charge.lands] : [])));
  for (let k = 0; k < c.log.length; k++) {
    if (!lands.has(c.log[k].text)) continue;
    let worst = 0;
    for (let j = k + 1; j < c.log.length && c.log[j].kind === 'hurt'; j++) {
      const h = c.heroes.find((x) => x.id === c.log[j].actor);
      const m = /takes (\d+)\./.exec(c.log[j].text);
      if (h && m) worst = Math.max(worst, Number(m[1]) / h.maxHp);
    }
    out.push(worst);
  }
  return out;
}

export interface RealResult {
  /** Climbs played. */
  climbs: number;
  /** Sessions left out because they had no front hero. */
  noFront: number;
  clear: number;
  deaths: number;
  /** Share of climbs sent home by the round limit. */
  limit: number;
  /** Share of climbs lost when the way out closed. */
  closed: number;
  rounds: number;
  second: number;
  worstCharge: number;
  charges: number;
}

export interface RealOptions {
  floor: number;
  level: number;
  party?: RealParty;
  climbs?: number;
  from?: number;
  focus?: boolean;
}

export function realProbe(o: RealOptions): RealResult {
  const climbs = o.climbs ?? 300;
  const from = o.from ?? 1;
  let n = 0, noFront = 0, clear = 0, deaths = 0, limit = 0, closed = 0, rounds = 0, second = 0, worstCharge = 0, charges = 0;
  for (let seed = from; seed < from + climbs; seed++) {
    let s = levelled(firstSession(seed), o.level, seed);
    s = { ...s, highestFloor: Math.max(s.highestFloor, o.floor - 1) };
    const setup = realParty(s, o.floor, o.party ?? 'five');
    if (!setup) { noFront++; continue; }
    s = step(s, { type: 'enterClimb', setup });
    if (!s.climb) throw new Error(`The climb on floor ${o.floor} with seed ${seed} was refused.`);
    for (let g = 0; g < 400 && !s.climb!.done; g++) {
      const c = s.climb!;
      const key = c.pause === 'charge' && o.focus && c.ordersLeft > 0 ? keeperKey(c) : null;
      if (key) s = step(s, { type: 'climbRound', order: { type: 'focus', enemy: key } });
      else if (c.pause) s = step(s, { type: 'climbRound' });
      else {
        const next = step(s, { type: 'climbSkip' });
        s = next === s ? step(s, { type: 'climbRound' }) : next;
      }
    }
    const c = s.climb!;
    if (!c.done) throw new Error(`The climb on floor ${o.floor} with seed ${seed} did not end.`);
    const last = c.log.at(-1)?.text ?? '';
    rounds += c.round;
    if ((c.stage ?? 1) === 2) second++;
    if ((c.scratch.timedOut ?? 0) > 0 || /does not tire/.test(last)) limit++;
    if (/way out closes/.test(last)) closed++;
    for (const x of chargeShares(c)) { charges++; worstCharge = Math.max(worstCharge, x); }
    s = step(s, { type: 'climbConclude' });
    const out = s.lastResult!.outcome;
    n++;
    if (out.cleared) clear++;
    deaths += out.checks.filter((k) => !k.survived).length;
  }
  const d = Math.max(1, n);
  return { climbs: n, noFront, clear: clear / d, deaths: deaths / d, limit: limit / d, closed: closed / d, rounds: rounds / d, second: second / d, worstCharge, charges: charges / d };
}

export function naturalLevel(floor: number): number {
  return floorByNumber(floor)!.levelLine - 2;
}
