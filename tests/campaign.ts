// The careful player, by rule, from a new game. It turns the warden's offer down, gives bunks by level, rests the
// idle, calls when fewer than seven named are left, upgrades the dormitory when it is rich, scouts a new floor
// first, repeats old floors while the party's median level is under the natural level of the next floor (at most
// six in a row), gives a Focus on the keeper at a charge warning, falls back at a break when two or more are down,
// and calls a retreat when a party of four or more is down to two standing. A new day every third climb.
//
// This file reads the real cast. A test that uses it must not mock the roster.

import { ENEMIES, floorByNumber } from '../src/engine/floors';
import { canPull } from '../src/engine/summon';
import { climberBunks, climbRefusal, dormUpgrade, newGame, step } from '../src/engine/game';
import type { ClimbSetup, GameState, HeroState, Order } from '../src/engine/types';

export const FIRST = ['hesper', 'tobin', 'mave'];

export interface Campaign {
  games: number;
  /** The highest floor cleared at the end, a game. */
  reached: number[];
  /** Named heroes alive at the end, a game. */
  aliveAtEnd: number[];
  /** Games where someone from the first session died on floors 1 to 3. */
  firstSessionLostEarly: number;
  /** Games that ended with no named hero left. */
  nobodyLeft: number;
  deathsByFloor: Record<number, number>;
  climbsByFloor: Record<number, number>;
  /** Climbs a game. */
  climbs: number[];
  /** Climbs sent home by the round limit, and escapes lost when the way closed. */
  limited: number;
  closed: number;
}

export const add = (o: Record<number, number>, k: number, n = 1) => { o[k] = (o[k] ?? 0) + n; };

export function date(d: number): string {
  return new Date(Date.UTC(2030, 0, 1 + d)).toISOString().slice(0, 10);
}

export const fit = (h: HeroState) => h.named && h.climber && !h.hurt && h.refusing.length === 0 && h.job !== 'cook' && (h.fracture ?? 0) < 5;

export function giveBunks(s: GameState): GameState {
  const trainees = s.roster.filter((h) => h.named && !h.climber).sort((a, b) => b.level - a.level || b.star - a.star);
  for (const h of trainees) {
    const b = climberBunks(s);
    if (b.used >= b.total) break;
    s = step(s, { type: 'setClimber', id: h.id, climber: true });
  }
  return s;
}

/** What a second player may ask of the party picker: heroes to leave at home, and heroes to take if they are fit. */
export interface PartyAsk {
  skip?: string[];
  must?: string[];
}

export function partyFor(s: GameState, floorN: number, scout: boolean, ask: PartyAsk = {}): ClimbSetup | null {
  const floor = floorByNumber(floorN)!;
  const room = floor.rule === 'narrow' ? 1 : 2;
  const skip = ask.skip ?? [];
  let named = s.roster.filter((h) => fit(h) && !skip.includes(h.id));
  if (named.length === 0) return null;
  named = named.sort((a, b) => b.level - a.level || b.star - a.star);
  const fronts = named.filter((h) => h.role === 'front');
  const medics = named.filter((h) => h.role === 'medic');
  const pick: HeroState[] = [];
  for (const h of fronts.slice(0, room)) pick.push(h);
  if (medics[0]) pick.push(medics[0]);
  for (const id of ask.must ?? []) { const h = named.find((x) => x.id === id); if (h && pick.length < 5 && !pick.includes(h)) pick.push(h); }
  for (const h of named) if (pick.length < 5 && !pick.includes(h)) pick.push(h);
  let members = pick;
  if (members.length < 3) {
    const spares = s.roster.filter((h) => !h.named).slice(0, 5 - members.length);
    members = [...members, ...spares];
  }
  const frontRow: HeroState[] = [];
  const backRow: HeroState[] = [];
  const order = [...members].sort((a, b) => (a.role === 'front' ? -1 : 0) - (b.role === 'front' ? -1 : 0));
  for (const h of order) {
    if (h.role === 'front' && frontRow.length < room) frontRow.push(h);
    else if (backRow.length < 3) backRow.push(h);
    else if (frontRow.length < room) frontRow.push(h);
  }
  if (frontRow.length < room && backRow.length > 0) {
    const cand = backRow.filter((h) => h.role !== 'medic').sort((a, b) => b.stats.stamina - a.stats.stamina)[0];
    if (cand && frontRow.length === 0) { backRow.splice(backRow.indexOf(cand), 1); frontRow.push(cand); }
  }
  const slots = [frontRow[0]?.id ?? '', frontRow[1]?.id ?? '', backRow[0]?.id ?? '', backRow[1]?.id ?? '', backRow[2]?.id ?? ''] as ClimbSetup['slots'];
  const leader = [...frontRow, ...backRow].filter((h) => h.named).sort((a, b) => b.level - a.level)[0];
  if (!leader) return null;
  const setup: ClimbSetup = { floor: floorN, slots, leader: leader.id, tactic: 'steady', scout };
  if (climbRefusal(s, setup)) return null;
  return setup;
}

export function fight(s: GameState): GameState {
  let guard = 0;
  while (s.climb && !s.climb.done && guard < 400) {
    guard++;
    const c = s.climb;
    let order: Order | undefined;
    if (c.pause === 'charge') {
      const k = c.enemies.find((e) => e.alive && ENEMIES[e.key.split('_')[0]]?.charge);
      if (k && c.ordersLeft > 0) order = { type: 'focus', enemy: k.key };
    } else if (c.pause === 'break') {
      if (c.heroes.filter((h) => h.downed).length >= 2) order = { type: 'fallBack' };
    } else if (!c.setup.scout && c.round >= 1 && c.ordersLeft > 0) {
      const up = c.heroes.filter((h) => !h.downed).length;
      if (c.heroes.length >= 4 && up <= 2) order = { type: 'retreat' };
    }
    s = step(s, { type: 'climbRound', order });
  }
  return s;
}

/**
 * What a second player adds to the careful one. plan replaces the party picker and may act in the Hall first;
 * started sees the game just after the party went up, and ended sees it once the result card is read.
 */
export interface CampaignHooks {
  plan(s: GameState, floorN: number, scout: boolean): [GameState, ClimbSetup | null];
  started?(s: GameState): void;
  ended?(s: GameState): void;
}

/** One game from this seed, played by the careful player, or by the careful player with these hooks added. */
export function playGame(seed: number, climbsMax: number, st: Campaign, hooks?: CampaignHooks): GameState {
  let s = newGame(seed);
  s = step(s, { type: 'begin' });
  s = step(s, { type: 'pickTutorial', id: FIRST[seed % 3] });
  s = step(s, { type: 'pull', banner: 'standard', count: 10 });
  s = step(s, { type: 'answerOffer', accept: false });
  const starters = new Set(s.roster.filter((h) => h.named).map((h) => h.id));
  let day = 0;
  s = step(s, { type: 'returnTo', today: date(day) });
  s = giveBunks(s);
  s = step(s, { type: 'restTheIdle' });
  let climbs = 0;
  let idle = 0;
  let repeatsInRow = 0;
  let lostEarly = false;
  let nobody = false;
  while (climbs < climbsMax) {
    const target = s.highestFloor + 1;
    if (!floorByNumber(target)) break;
    if (s.roster.filter((h) => h.named).length < 7) {
      for (let k = 0; k < 3; k++) {
        if (!canPull(s, 'standard', 1)) { const n = step(s, { type: 'pull', banner: 'standard', count: 1 }); if (n === s) break; s = n; }
        else if (!canPull(s, 'premium', 1)) { const n = step(s, { type: 'pull', banner: 'premium', count: 1 }); if (n === s) break; s = n; }
        else break;
      }
      s = giveBunks(s);
    }
    const up = dormUpgrade(s);
    if (up && s[up.currency] >= up.cost + (up.currency === 'grit' ? 2000 : 40) && climberBunks(s).used >= climberBunks(s).total && s.roster.some((h) => h.named && !h.climber)) {
      s = step(s, { type: 'upgradeDormitory' });
      s = giveBunks(s);
    }
    s = step(s, { type: 'restTheIdle' });
    let floorN = target;
    let scout = false;
    const levels = s.roster.filter(fit).sort((a, b) => b.level - a.level).slice(0, 5).map((h) => h.level).sort((a, b) => a - b);
    const median = levels[Math.floor(levels.length / 2)] ?? 1;
    const natural = floorByNumber(target)!.levelLine - 2;
    if (median < natural && s.highestFloor > 0 && repeatsInRow < 6) {
      let best = 0;
      for (let f = s.highestFloor; f >= 1; f--) if (floorByNumber(f)!.levelLine >= median) { best = f; break; }
      if (best > 0) { floorN = best; repeatsInRow++; }
    }
    if (floorN === target) {
      repeatsInRow = 0;
      if (!s.floorsKnown.includes(target)) scout = true;
    }
    let setup: ClimbSetup | null;
    if (hooks) [s, setup] = hooks.plan(s, floorN, scout);
    else setup = partyFor(s, floorN, scout);
    if (!setup) {
      idle++;
      if (s.roster.filter((h) => h.named).length === 0 && canPull(s, 'standard', 1) && canPull(s, 'premium', 1)) { nobody = true; break; }
      if (idle > 6) break;
      day++;
      s = step(s, { type: 'returnTo', today: date(day) });
      s = step(s, { type: 'dailyPull', today: date(day) });
      s = giveBunks(s);
      continue;
    }
    idle = 0;
    s = step(s, { type: 'enterClimb', setup });
    if (!s.climb) throw new Error(`The careful player's climb was refused, seed ${seed}, climb ${climbs + 1}.`);
    hooks?.started?.(s);
    s = fight(s);
    const c = s.climb!;
    const last = c.log.at(-1)?.text ?? '';
    if (/does not tire/.test(last)) st.limited++;
    if (/way out closes/.test(last)) st.closed++;
    s = step(s, { type: 'climbConclude' });
    const dead = s.lastResult!.outcome.checks.filter((k) => !k.survived);
    climbs++;
    add(st.climbsByFloor, floorN);
    add(st.deathsByFloor, floorN, dead.length);
    if (floorN <= 3 && dead.some((d) => starters.has(d.id))) lostEarly = true;
    s = step(s, { type: 'clearResult' });
    hooks?.ended?.(s);
    if (climbs % 3 === 0) {
      day++;
      s = step(s, { type: 'returnTo', today: date(day) });
      s = step(s, { type: 'dailyPull', today: date(day) });
      s = giveBunks(s);
    }
    if (s.roster.filter((h) => h.named).length === 0) {
      let n = s;
      if (!canPull(s, 'standard', 1)) n = step(s, { type: 'pull', banner: 'standard', count: 1 });
      if (n.roster.filter((h) => h.named).length === 0) { nobody = true; s = n; break; }
      s = giveBunks(n);
    }
  }
  st.games++;
  st.reached.push(s.highestFloor);
  st.climbs.push(climbs);
  st.aliveAtEnd.push(s.roster.filter((h) => h.named).length);
  if (lostEarly) st.firstSessionLostEarly++;
  if (nobody || s.roster.filter((h) => h.named).length === 0) st.nobodyLeft++;
  return s;
}

/** One careful game from this seed, and the game as it stands at the end. The recorded run reads it. */
export function carefulGame(seed: number, climbsMax = 150): GameState {
  const st: Campaign = { games: 0, reached: [], aliveAtEnd: [], firstSessionLostEarly: 0, nobodyLeft: 0, deathsByFloor: {}, climbsByFloor: {}, climbs: [], limited: 0, closed: 0 };
  return playGame(seed, climbsMax, st);
}

/** Plays this many careful games from the first seed on, each of at most climbsMax climbs. */
export const emptyCampaign = (): Campaign => ({ games: 0, reached: [], aliveAtEnd: [], firstSessionLostEarly: 0, nobodyLeft: 0, deathsByFloor: {}, climbsByFloor: {}, climbs: [], limited: 0, closed: 0 });

export function campaign(games: number, from = 1, climbsMax = 150): Campaign {
  const st = emptyCampaign();
  for (let seed = from; seed < from + games; seed++) playGame(seed, climbsMax, st);
  return st;
}

export function campaignReport(c: Campaign): string {
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const cleared = c.reached.filter((r) => r >= 20).length;
  const floors = Object.keys(c.climbsByFloor).map(Number).sort((a, b) => a - b)
    .map((f) => `${f}: ${((c.deathsByFloor[f] ?? 0) / c.climbsByFloor[f]).toFixed(2)} (${c.climbsByFloor[f]})`).join(', ');
  return [
    `careful player, ${c.games} games: floor 20 cleared in ${(100 * cleared / c.games).toFixed(1)} percent, no named hero left in ${(100 * c.nobodyLeft / c.games).toFixed(1)} percent, a first session hero lost on floors 1 to 3 in ${(100 * c.firstSessionLostEarly / c.games).toFixed(1)} percent`,
    `mean highest floor ${mean(c.reached).toFixed(2)}, mean climbs ${mean(c.climbs).toFixed(1)}, named alive at the end ${mean(c.aliveAtEnd).toFixed(2)}, sent home by the limit ${c.limited}, way closed ${c.closed}`,
    `deaths a climb by floor (climbs): ${floors}`,
  ].join('\n');
}
