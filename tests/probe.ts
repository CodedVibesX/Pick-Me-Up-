// The balance probe of the floors. A party of class kit heroes born at three stars, levelled to an exact level
// with the engine's own seeded experience rule, sent up one floor on the steady tactic, no meal, fixed seeds.
// It goes on at the break of a boss floor. With focus set it gives a Focus order on the keeper at every charge
// warning, while orders last.
//
// The kit heroes come from the fixture roster, so a test file that uses this probe must feed it in:
//
//   vi.mock('../src/data/roster.json', async () => (await import('./fixtures/rosterMock')).rosterModule());
//   vi.mock('../src/data/signatures.json', async () => (await import('./fixtures/rosterMock')).signaturesModule());

import { concludeClimb, skipClimb, startClimb, stepClimb } from '../src/engine/combat';
import { ENEMIES, floorByNumber } from '../src/engine/floors';
import { gainXp, xpToNext } from '../src/engine/leveling';
import { seedRng } from '../src/engine/rng';
import type { ClimbState, HeroState, Role } from '../src/engine/types';
import { hall, makeHero, setupOf } from './helpers';

/** Fixture heroes by class: two front, a medic, a back and a caster. */
const FIVE: [string, Role][] = [['orrin', 'front'], ['edda', 'front'], ['brin', 'medic'], ['tamsin', 'back'], ['dalia', 'caster']];
/** Front, back and medic. */
const THREE: [string, Role][] = [['orrin', 'front'], ['tamsin', 'back'], ['brin', 'medic']];

export type PartyName = 'five' | 'three';

export interface ProbeResult {
  climbs: number;
  /** Share of climbs cleared, 0 to 1. */
  clear: number;
  /** Heroes dead a climb. */
  deaths: number;
  /** Rounds a climb. */
  rounds: number;
  /** Share of climbs that reached a second stage. */
  second: number;
  /** The largest share of full health one charge took from one hero. 0 when no charge landed. */
  worstCharge: number;
  /** Charges that landed, a climb. */
  charges: number;
}

/** The experience a fresh hero born at birthStar needs to go from level 1 to this level. */
export function xpForLevel(level: number, birthStar = 3): number {
  let sum = 0;
  for (let l = 1; l < level; l++) sum += xpToNext(l, birthStar);
  return sum;
}

/** One kit hero born at three stars, levelled with the engine's own rule and dice. */
export function kitHero(id: string, role: Role, level: number, seed: number): HeroState {
  const fresh = makeHero(id, role, 3);
  if (level <= 1) return fresh;
  const [grown] = gainXp(fresh, xpForLevel(level), seedRng(seed));
  return grown;
}

/** The slots for a party on this floor. On a narrow floor only one stands in front, so the second front hero stays home. */
function slotsFor(party: PartyName, floor: number, roster: HeroState[]): string[] {
  const narrow = floorByNumber(floor)?.rule === 'narrow';
  if (party === 'three') return [roster[0].id, '', roster[1].id, roster[2].id, ''];
  if (narrow) return [roster[0].id, '', roster[2].id, roster[3].id, roster[4].id];
  return roster.map((h) => h.id);
}

/** The living enemy with a charge, if there is one. */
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

/** Plays one climb to its end. */
export function playClimb(floor: number, level: number, seed: number, party: PartyName = 'five', focus = false): { climb: ClimbState; deaths: number } {
  const list = party === 'five' ? FIVE : THREE;
  const roster = list.map(([id, role], k) => kitHero(id, role, level, seed * 31 + k));
  const slots = slotsFor(party, floor, roster);
  const state = hall(roster.filter((h) => slots.includes(h.id)), seed, { highestFloor: floor - 1 });
  let c = startClimb(state, setupOf(floor, slots, roster[0].id));
  let guard = 0;
  while (!c.done && guard < 200) {
    guard += 1;
    const key = c.pause === 'charge' && focus ? keeperKey(c) : null;
    c = key ? stepClimb(c, { type: 'focus', enemy: key }) : c.pause ? stepClimb(c) : skipClimb(c);
  }
  if (!c.done) throw new Error(`The climb on floor ${floor} with seed ${seed} did not end.`);
  const outcome = concludeClimb(state, c);
  return { climb: c, deaths: outcome.checks.filter((k) => !k.survived).length };
}

export interface ProbeOptions {
  floor: number;
  level: number;
  party?: PartyName;
  climbs?: number;
  /** The first seed. Seeds run on from it. */
  from?: number;
  focus?: boolean;
}

export function probe(o: ProbeOptions): ProbeResult {
  const climbs = o.climbs ?? 300;
  const from = o.from ?? 1;
  let cleared = 0;
  let deaths = 0;
  let rounds = 0;
  let second = 0;
  let worstCharge = 0;
  let charges = 0;
  for (let seed = from; seed < from + climbs; seed++) {
    const { climb, deaths: d } = playClimb(o.floor, o.level, seed, o.party ?? 'five', o.focus ?? false);
    if (climb.cleared) cleared += 1;
    deaths += d;
    rounds += climb.round;
    if (climb.stage === 2) second += 1;
    const shares = chargeShares(climb);
    charges += shares.length;
    for (const s of shares) worstCharge = Math.max(worstCharge, s);
  }
  return { climbs, clear: cleared / climbs, deaths: deaths / climbs, rounds: rounds / climbs, second: second / climbs, worstCharge, charges: charges / climbs };
}

/** The natural level of a floor: what a fresh three star reaches from the first clears of every floor below. */
export function naturalLevel(floor: number): number {
  const f = floorByNumber(floor);
  if (!f) throw new Error(`There is no floor ${floor}.`);
  return f.levelLine - 2;
}
