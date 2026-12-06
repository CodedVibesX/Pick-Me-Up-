import { describe, expect, it } from 'vitest';
import {
  MOVES, applyClimb, concludeClimb, duel, rollDeathCheck, saveChance, skipClimb, startClimb, stepClimb,
} from '../src/engine/combat';
import { ENEMIES, FLOORS, MISSION_TYPES, floorByNumber } from '../src/engine/floors';
import { baseStats, gainXp } from '../src/engine/leveling';
import { seedRng } from '../src/engine/rng';
import type { ClimbSetup, ClimbState, GameState, HeroState, Role, Tactic } from '../src/engine/types';

// ----- helpers ---------------------------------------------------------------

function makeHero(id: string, role: Role, birthStar = 1, extra: Partial<HeroState> = {}): HeroState {
  return {
    id, name: id[0].toUpperCase() + id.slice(1), named: true, birthStar, star: birthStar, level: 1, xp: 0,
    stats: baseStats(birthStar, role), role, morale: 70, bond: 0, fracture: 0, climber: true,
    scars: 0, survivedClimbs: 0, skillRanks: {}, job: 'none', memory: [], sawEditedVision: false,
    ...extra,
  };
}

function makeState(roster: HeroState[], seed: number, extra: Partial<GameState> = {}): GameState {
  return {
    version: 1, rng: seedRng(seed), phase: 'hall', grit: 0, keystones: 0, pity: 0, dormLevel: 1,
    buildings: {}, tier: 1, roster, ossuary: [], everOwned: roster.filter((h) => h.named).map((h) => h.id),
    fillerCount: 0, pairBonds: {}, flags: [], highestFloor: 0, floorsKnown: [], lastDailyPull: null,
    lastSummon: [], tutorialHero: null, climb: null, lastResult: null, ...extra,
  };
}

function setupOf(floor: number, slots: string[], leader: string, tactic: Tactic = 'steady'): ClimbSetup {
  const s = [...slots, '', '', '', '', ''].slice(0, 5) as ClimbSetup['slots'];
  return { floor, slots: s, leader, tactic, scout: false };
}

const trio = () => [makeHero('ana', 'front'), makeHero('bo', 'back'), makeHero('cy', 'medic')];
const trioSlots = ['ana', '', 'bo', 'cy', ''];

const five = () => [
  makeHero('ana', 'front'), makeHero('dee', 'front'), makeHero('bo', 'back'), makeHero('cy', 'medic'), makeHero('eli', 'scout'),
];
const fiveSlots = ['ana', 'dee', 'bo', 'cy', 'eli'];

function clearRate(floor: number, roster: () => HeroState[], slots: string[], seeds = 300, tactic: Tactic = 'steady'): number {
  let cleared = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const state = makeState(roster(), seed);
    const end = skipClimb(startClimb(state, setupOf(floor, slots, slots.find((x) => x)!, tactic)));
    expect(end.done).toBe(true);
    if (end.cleared) cleared += 1;
  }
  return cleared / seeds;
}

/** A finished climb with one hero downed, for death check tests. */
function downedClimb(state: GameState, slots: string[], leader: string, downedId: string, seed: number, tactic: Tactic = 'steady'): ClimbState {
  const c = startClimb(state, setupOf(1, slots, leader, tactic));
  const out: ClimbState = JSON.parse(JSON.stringify(c));
  for (const h of out.heroes) if (h.id === downedId) { h.hp = 0; h.downed = true; }
  out.round = 1;
  out.done = true;
  out.rng = seedRng(seed);
  return out;
}

function seedWhere(chance: number, survived: boolean): number {
  for (let s = 1; s < 10000; s++) if (rollDeathCheck('x', chance, seedRng(s))[0].survived === survived) return s;
  throw new Error('no seed');
}

// ----- data ------------------------------------------------------------------

describe('floor data', () => {
  it('has six floors with the mission types from the story bible', () => {
    expect(FLOORS.map((f) => f.number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(FLOORS.map((f) => f.mission)).toEqual(['subjugate', 'explore', 'defend', 'escort', 'survive', 'seize']);
    expect(MISSION_TYPES).toEqual(['subjugate', 'survive', 'explore', 'defend', 'escort', 'seize', 'escape']);
    expect(floorByNumber(5)!.roundsTarget).toBe(8);
    expect(floorByNumber(6)!.roundsTarget).toBe(5);
    expect(floorByNumber(9)).toBeUndefined();
    for (const f of FLOORS) {
      expect(f.hidden.flag).toMatch(new RegExp(`^floor${f.number}\\.hidden\\.`));
      for (const g of f.enemies) expect(ENEMIES[g.kind]).toBeDefined();
    }
  });
});

// ----- balance ---------------------------------------------------------------

describe('balance', () => {
  it('floor 1 with three fresh star 1 heroes clears 55 to 90 percent of the time', () => {
    const rate = clearRate(1, trio, trioSlots);
    console.log(`floor 1, trio: ${(rate * 100).toFixed(1)} percent`);
    expect(rate).toBeGreaterThanOrEqual(0.55);
    expect(rate).toBeLessThanOrEqual(0.9);
  });

  it('floor 1 with one fresh front hero alone clears at most 10 percent of the time', () => {
    const rate = clearRate(1, () => [makeHero('ana', 'front')], ['ana']);
    console.log(`floor 1, solo: ${(rate * 100).toFixed(1)} percent`);
    expect(rate).toBeLessThanOrEqual(0.1);
  });

  it('a star 1 hero at level 20 beats a fresh star 3 hero in at least 70 percent of duels', () => {
    let vet = makeHero('vet', 'front', 1);
    let rng = seedRng(42);
    while (vet.level < 20) [vet, rng] = gainXp(vet, 1000, rng);
    expect(vet.level).toBe(20);
    const rookie = makeHero('rookie', 'front', 3);
    let wins = 0;
    const seeds = 300;
    for (let s = 1; s <= seeds; s++) if (duel(vet, rookie, seedRng(s)).winner === 'vet') wins += 1;
    console.log(`duel, level 20 star 1 over fresh star 3: ${((wins / seeds) * 100).toFixed(1)} percent`);
    expect(wins / seeds).toBeGreaterThanOrEqual(0.7);
  });

  it('floor 5 with five fresh star 1 heroes clears under 35 percent of the time', () => {
    const rate = clearRate(5, five, fiveSlots);
    console.log(`floor 5, five: ${(rate * 100).toFixed(1)} percent`);
    expect(rate).toBeLessThan(0.35);
  });
});

// ----- determinism -----------------------------------------------------------

describe('determinism', () => {
  it('gives the same log for the same seed and inputs', () => {
    const a = skipClimb(startClimb(makeState(trio(), 77), setupOf(1, trioSlots, 'ana')));
    const b = skipClimb(startClimb(makeState(trio(), 77), setupOf(1, trioSlots, 'ana')));
    expect(a.log).toEqual(b.log);
    expect(a).toEqual(b);
  });

  it('survives a JSON round trip in the middle of a fight', () => {
    let c = startClimb(makeState(five(), 5), setupOf(3, fiveSlots, 'ana'));
    c = stepClimb(c);
    c = stepClimb(c, { type: 'focus', enemy: 'drips_2' });
    c = stepClimb(c);
    const copy: ClimbState = JSON.parse(JSON.stringify(c));
    expect(skipClimb(copy)).toEqual(skipClimb(c));
  });

  it('never mutates the climb it is given', () => {
    const c = startClimb(makeState(trio(), 3), setupOf(1, trioSlots, 'ana'));
    const before = JSON.stringify(c);
    stepClimb(c, { type: 'item', hero: 'ana' });
    skipClimb(c);
    expect(JSON.stringify(c)).toBe(before);
  });
});

// ----- orders ----------------------------------------------------------------

describe('orders', () => {
  it('spends one charge per order and ignores a fourth', () => {
    let c = startClimb(makeState(five(), 8), setupOf(5, fiveSlots, 'ana'));
    expect(c.ordersLeft).toBe(3);
    c = stepClimb(c, { type: 'focus', enemy: 'weighmen_1' });
    expect(c.ordersLeft).toBe(2);
    expect(c.log.some((l) => l.kind === 'order' && l.text.startsWith('Order:'))).toBe(true);
    c = stepClimb(c, { type: 'cover', ally: 'bo' });
    expect(c.ordersLeft).toBe(1);
    // Nobody carries a salve yet, so an Item order has nothing to use and is not spent.
    c = stepClimb(c, { type: 'item', hero: 'cy' });
    expect(c.ordersLeft).toBe(1);
    expect(c.log.some((l) => l.kind === 'order' && l.text === 'Cy has nothing to use. No order is spent.')).toBe(true);
    const target = c.enemies.find((e) => e.alive && e.key.startsWith('weighmen'))!;
    c = stepClimb(c, { type: 'focus', enemy: target.key });
    expect(c.ordersLeft).toBe(0);
    expect(c.done).toBe(false);
    const before = c.log.length;
    c = stepClimb(c, { type: 'retreat' });
    expect(c.ordersLeft).toBe(0);
    expect(c.retreated).toBe(false);
    expect(c.log.slice(before).some((l) => l.kind === 'order' && l.text.includes('No orders are left'))).toBe(true);
  });

  it('keeps the charge when an order has nothing to act on', () => {
    // Floor 2 has the Slackwater. It cannot be broken, so it cannot be a focus.
    let c = startClimb(makeState(trio(), 6), setupOf(2, trioSlots, 'ana'));
    c = stepClimb(c, { type: 'focus', enemy: 'slackwater_1' });
    expect(c.ordersLeft).toBe(3);
    expect(c.scratch.focusLeft).toBe(0);
    expect(c.log.filter((l) => l.text === 'There is nothing there to focus on. No order is spent.')).toHaveLength(1);
    // Something that is not there at all is refused the same way.
    c = stepClimb(c, { type: 'focus', enemy: 'nobody_9' });
    expect(c.ordersLeft).toBe(3);
    expect(c.log.filter((l) => l.text === 'There is nothing there to focus on. No order is spent.')).toHaveLength(2);
    // Cover for someone who is already down is refused too, and does not count as using Cover.
    const down: ClimbState = JSON.parse(JSON.stringify(c));
    const bo = down.heroes.find((h) => h.id === 'bo')!;
    bo.hp = 0;
    bo.downed = true;
    const after = stepClimb(down, { type: 'cover', ally: 'bo' });
    expect(after.ordersLeft).toBe(3);
    expect(after.scratch.coverUsed).toBe(0);
    expect(after.log.some((l) => l.text === 'There is nobody standing there to cover. No order is spent.')).toBe(true);
  });

  it('skipClimb throws away unused orders', () => {
    const c = skipClimb(startClimb(makeState(trio(), 4), setupOf(1, trioSlots, 'ana')));
    expect(c.done).toBe(true);
    expect(c.ordersLeft).toBe(0);
  });

  it('retreat forfeits the clear and keeps the living', () => {
    const state = makeState(trio(), 12);
    let c = startClimb(state, setupOf(1, trioSlots, 'ana'));
    c = stepClimb(c);
    expect(c.done).toBe(false);
    const heroesBefore = JSON.parse(JSON.stringify(c.heroes));
    c = stepClimb(c, { type: 'retreat' });
    expect(c.done).toBe(true);
    expect(c.retreated).toBe(true);
    expect(c.cleared).toBe(false);
    expect(c.ordersLeft).toBe(2);
    expect(c.heroes).toEqual(heroesBefore);
    const out = concludeClimb(state, c);
    expect(out.cleared).toBe(false);
    expect(out.retreated).toBe(true);
    expect(out.grit).toBe(0);
    expect(out.keystones).toBe(0);
    expect(out.standing.sort()).toEqual(heroesBefore.filter((h: { downed: boolean }) => !h.downed).map((h: { id: string }) => h.id).sort());
    expect(out.hiddenFlag).toBeNull();
    // A retreat with everyone standing still brings the floor home.
    const after = applyClimb(state, out, ['Ana', 'Bo', 'Cy']);
    expect(after.floorsKnown).toContain(1);
    expect(after.highestFloor).toBe(0);
    expect(after.grit).toBe(0);
  });

  it('focus makes every hero hit that enemy while it lives', () => {
    let c = startClimb(makeState(trio(), 21), setupOf(1, trioSlots, 'ana'));
    c = stepClimb(c, { type: 'focus', enemy: 'sounders_1' });
    const round1 = c.log.filter((l) => l.round === 1 && (l.kind === 'strike' || l.kind === 'skill') && l.actor && l.target?.includes('_'));
    expect(round1.length).toBeGreaterThan(0);
    for (const l of round1) expect(l.target).toBe('sounders_1');
  });
});

// ----- starting rules --------------------------------------------------------

describe('startClimb', () => {
  it('throws for bad parties', () => {
    const state = makeState([...trio(), makeHero('spare', 'front', 1, { named: false }), makeHero('worn', 'back', 1, { fracture: 5 })], 1, {
      ossuary: [{ id: 'gone', name: 'Gone', named: true, star: 1, birthStar: 1, cause: 'floor', floor: 1, party: [], order: 1 }],
      everOwned: ['ana', 'bo', 'cy', 'worn', 'gone'],
    });
    expect(() => startClimb(state, setupOf(1, ['gone', '', 'bo'], 'bo'))).toThrow(Error);
    expect(() => startClimb(state, setupOf(1, ['ana', 'ana'], 'ana'))).toThrow(Error);
    expect(() => startClimb(state, setupOf(1, [], 'ana'))).toThrow(Error);
    expect(() => startClimb(state, setupOf(1, ['ana', '', 'bo'], 'cy'))).toThrow(Error);
    expect(() => startClimb(state, setupOf(1, ['spare', '', 'bo'], 'spare'))).toThrow(Error);
    expect(() => startClimb(state, setupOf(1, ['worn', '', 'bo'], 'bo'))).toThrow(Error);
    expect(() => startClimb(state, setupOf(1, ['ana', 'spare', 'bo'], 'ana'))).not.toThrow();
  });

  it('seeds the climb from the game dice', () => {
    const a = startClimb(makeState(trio(), 1), setupOf(1, trioSlots, 'ana'));
    const b = startClimb(makeState(trio(), 2), setupOf(1, trioSlots, 'ana'));
    expect(a.rng).not.toEqual(b.rng);
    expect(a.heroes.map((h) => h.slot)).toEqual([0, 2, 3]);
  });
});

// ----- death checks ----------------------------------------------------------

describe('death checks', () => {
  it('adjusts the chance for medic, bond, tactic and clamps it', () => {
    expect(saveChance({ medicStanding: false, bond: 0, tactic: 'steady' })).toBe(50);
    expect(saveChance({ medicStanding: true, bond: 0, tactic: 'steady' })).toBe(60);
    expect(saveChance({ medicStanding: false, bond: 1, tactic: 'steady' })).toBe(55);
    expect(saveChance({ medicStanding: false, bond: 3, tactic: 'steady' })).toBe(60);
    expect(saveChance({ medicStanding: false, bond: 0, tactic: 'aggressive' })).toBe(40);
    expect(saveChance({ medicStanding: false, bond: 0, tactic: 'cautious' })).toBe(65);
    expect(saveChance({ medicStanding: true, bond: 3, tactic: 'cautious' })).toBe(85);
    expect(saveChance({ medicStanding: true, bond: 30, tactic: 'cautious' })).toBe(85);
    expect(saveChance({ medicStanding: true, bond: 3, tactic: 'cautious' })).toBeLessThanOrEqual(95);
  });

  it('rolls three successes or three failures with a forced chance', () => {
    expect(rollDeathCheck('x', 100, seedRng(1))[0]).toEqual({ id: 'x', saves: [true, true, true], survived: true });
    expect(rollDeathCheck('x', 0, seedRng(1))[0]).toEqual({ id: 'x', saves: [false, false, false], survived: false });
  });

  it('three failures kill, three successes bring the hero home with a scar', () => {
    const roster = [makeHero('ana', 'front'), makeHero('bo', 'back')];
    const state = makeState(roster, 1);
    const dieSeed = seedWhere(50, false);
    const liveSeed = seedWhere(50, true);

    const deadClimb = downedClimb(state, ['ana', '', 'bo'], 'ana', 'bo', dieSeed);
    const lost = concludeClimb(state, deadClimb);
    expect(lost.checks).toHaveLength(1);
    expect(lost.checks[0].saves.filter((x) => !x)).toHaveLength(3);
    expect(lost.checks[0].survived).toBe(false);
    const afterLoss = applyClimb(state, lost, ['Ana', 'Bo']);
    expect(afterLoss.roster.map((h) => h.id)).toEqual(['ana']);
    expect(afterLoss.ossuary).toEqual([
      { id: 'bo', name: 'Bo', named: true, star: 1, birthStar: 1, cause: 'floor', floor: 1, party: ['Ana', 'Bo'], order: 1 },
    ]);
    expect(afterLoss.everOwned).toContain('bo');
    expect(afterLoss.roster[0].memory).toEqual(['Bo is dead. Floor 1.']);
    // A death in the party costs 15. Nothing is added back, because the floor was not cleared.
    expect(afterLoss.roster[0].morale).toBe(70 - 15);
    expect(afterLoss.roster[0].survivedClimbs).toBe(0);
    expect(() => startClimb(afterLoss, setupOf(1, ['bo', '', 'ana'], 'ana'))).toThrow(Error);

    const liveClimb = downedClimb(state, ['ana', '', 'bo'], 'ana', 'bo', liveSeed);
    const saved = concludeClimb(state, liveClimb);
    expect(saved.checks[0].saves.filter((x) => x)).toHaveLength(3);
    expect(saved.checks[0].survived).toBe(true);
    const afterSave = applyClimb(state, saved, ['Ana', 'Bo']);
    const bo = afterSave.roster.find((h) => h.id === 'bo')!;
    expect(bo.scars).toBe(1);
    // Carried home from a floor that was not cleared: a scar, and no clear to count.
    expect(bo.survivedClimbs).toBe(0);
    // Nobody landed a blow, so the best of the climb is the first in slot order.
    expect(saved.mvp).toBe('ana');
    expect(afterSave.ossuary).toHaveLength(0);
  });

  it('uses the medic, bond and tactic when rolling', () => {
    const roster = [makeHero('ana', 'front'), makeHero('bo', 'back'), makeHero('cy', 'medic')];
    // Seed 1 on a forced chance: compare against rolling by hand.
    for (const [tactic, bond, chance] of [['steady', 0, 60], ['aggressive', 2, 60], ['cautious', 1, 80]] as const) {
      const state = makeState(roster, 1, { pairBonds: bond ? { 'ana|bo': bond } : {} });
      const c = downedClimb(state, ['ana', '', 'bo', 'cy'], 'ana', 'bo', 99, tactic);
      const out = concludeClimb(state, c);
      expect(out.checks[0]).toEqual(rollDeathCheck('bo', chance, seedRng(99))[0]);
    }
  });

  it('gives a one star and a five star the same rule', () => {
    const low = [makeHero('ana', 'front'), makeHero('bo', 'back', 1)];
    const high = [makeHero('ana', 'front'), makeHero('bo', 'back', 5)];
    for (let seed = 1; seed <= 30; seed++) {
      const s1 = makeState(low, 1);
      const s5 = makeState(high, 1);
      const a = concludeClimb(s1, downedClimb(s1, ['ana', '', 'bo'], 'ana', 'bo', seed));
      const b = concludeClimb(s5, downedClimb(s5, ['ana', '', 'bo'], 'ana', 'bo', seed));
      expect(a.checks).toEqual(b.checks);
    }
  });
});

// ----- outcomes and the game state ---------------------------------------------

describe('outcomes', () => {
  it('a total wipe fills the ossuary and does not reveal the floor', () => {
    let found = false;
    for (let seed = 1; seed < 400 && !found; seed++) {
      const state = makeState([makeHero('ana', 'front')], seed);
      const c = skipClimb(startClimb(state, setupOf(1, ['ana'], 'ana')));
      if (c.cleared) continue;
      const out = concludeClimb(state, c);
      if (out.checks.length !== 1 || out.checks[0].survived) continue;
      found = true;
      expect(out.revealsFloor).toBe(false);
      expect(out.mvp).toBeNull();
      expect(out.standing).toEqual([]);
      const after = applyClimb(state, out, ['Ana']);
      expect(after.floorsKnown).not.toContain(1);
      expect(after.roster).toHaveLength(0);
      expect(after.ossuary.map((d) => d.id)).toEqual(['ana']);
      expect(after.everOwned).toContain('ana');
    }
    expect(found).toBe(true);
  });

  it('one survivor of a failed climb reveals the floor', () => {
    let found = false;
    for (let seed = 1; seed < 400 && !found; seed++) {
      const state = makeState([makeHero('ana', 'front')], seed);
      const c = skipClimb(startClimb(state, setupOf(1, ['ana'], 'ana')));
      if (c.cleared) continue;
      const out = concludeClimb(state, c);
      if (!out.checks[0]?.survived) continue;
      found = true;
      expect(out.revealsFloor).toBe(true);
      expect(out.mvp).toBe('ana');
      expect(out.xp.ana).toBe(0);
      const after = applyClimb(state, out, ['Ana']);
      expect(after.floorsKnown).toEqual([1]);
      expect(after.roster[0].scars).toBe(1);
    }
    expect(found).toBe(true);
  });

  it('pays a first clear in full and a repeat clear half, with no keystones', () => {
    let seed = 1;
    let out;
    let state: GameState;
    for (;; seed++) {
      state = makeState(trio(), seed);
      const c = skipClimb(startClimb(state, setupOf(1, trioSlots, 'ana')));
      if (c.cleared) { out = concludeClimb(state, c); break; }
    }
    expect(out.firstClear).toBe(true);
    expect(out.grit).toBe(400);
    expect(out.keystones).toBe(10);
    const after = applyClimb(state, out, ['Ana', 'Bo', 'Cy']);
    expect(after.highestFloor).toBe(1);
    expect(after.grit).toBe(400);
    expect(after.keystones).toBe(10);
    expect(after.floorsKnown).toEqual([1]);
    expect(after.rng).not.toEqual(state.rng);
    const back = [...out.standing, ...out.checks.filter((k) => k.survived).map((k) => k.id)];
    for (const id of back) expect(after.roster.find((h) => h.id === id)!.survivedClimbs).toBe(1);
    if (back.includes('ana') && back.includes('bo')) expect(after.pairBonds['ana|bo']).toBe(1);

    // A repeat clear from the new state.
    for (let s2 = 1; ; s2++) {
      const st = { ...after, rng: seedRng(s2) };
      const c = skipClimb(startClimb(st, setupOf(1, after.roster.slice(0, 1).map((h) => h.id).concat(['', ...after.roster.slice(1).map((h) => h.id)]), after.roster[0].id)));
      if (!c.cleared) continue;
      const again = concludeClimb(st, c);
      expect(again.firstClear).toBe(false);
      expect(again.grit).toBe(200);
      expect(again.keystones).toBe(0);
      break;
    }
  });

  it('names the mvp as the one who came back with the most damage', () => {
    const state = makeState(trio(), 30);
    const c = skipClimb(startClimb(state, setupOf(1, trioSlots, 'ana')));
    const out = concludeClimb(state, c);
    const back = c.heroes.filter((h) => out.standing.includes(h.id) || out.checks.some((k) => k.id === h.id && k.survived));
    if (back.length === 0) expect(out.mvp).toBeNull();
    else {
      const top = Math.max(...back.map((h) => h.damageDealt));
      expect(out.mvp).toBe(back.find((h) => h.damageDealt === top)!.id);
    }
  });

  it('only concludes a finished climb', () => {
    const state = makeState(trio(), 1);
    expect(() => concludeClimb(state, startClimb(state, setupOf(1, trioSlots, 'ana')))).toThrow(Error);
  });

  it('applyClimb never mutates the state it was given', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = makeState(trio(), seed);
      const out = concludeClimb(state, skipClimb(startClimb(state, setupOf(1, trioSlots, 'ana'))));
      const before = JSON.stringify(state);
      applyClimb(state, out, ['Ana', 'Bo', 'Cy']);
      expect(JSON.stringify(state)).toBe(before);
    }
  });

  it('sets the hidden flag on floor 1 only for a clear with nobody downed', () => {
    let seen = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const state = makeState(five(), seed);
      const c = skipClimb(startClimb(state, setupOf(1, fiveSlots, 'ana')));
      const out = concludeClimb(state, c);
      const expected = c.cleared && c.heroes.every((h) => !h.downed) ? 'floor1.hidden.quarryMark' : null;
      expect(out.hiddenFlag).toBe(expected);
      if (expected) {
        seen += 1;
        expect(applyClimb(state, out, []).flags).toEqual(['floor1.hidden.quarryMark']);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

// ----- words in the log --------------------------------------------------------

describe('log words', () => {
  const dash = /[â€’â€“â€”â€•]|[A-Za-z]-[A-Za-z0-9]|[0-9]-[A-Za-z]/;

  it('uses plain words, no dashes, and never softens a death', () => {
    for (const floor of [1, 2, 3, 4, 5, 6]) {
      for (let seed = 1; seed <= 15; seed++) {
        const state = makeState(five(), seed, { floorsKnown: seed % 2 ? [floor] : [] });
        let c = startClimb(state, setupOf(floor, fiveSlots, 'ana', seed % 3 === 0 ? 'aggressive' : 'steady'));
        c = stepClimb(c, { type: 'cover', ally: 'bo' });
        c = skipClimb(c);
        for (const l of c.log) {
          expect(l.text).not.toMatch(dash);
          expect(l.text.toLowerCase()).not.toContain('at rest');
          expect(l.text.trim().length).toBeGreaterThan(0);
        }
        for (const l of c.log.filter((x) => x.kind === 'down')) {
          expect(l.text).toMatch(/goes down\.$/);
          expect(l.expression).toBe('sad');
        }
      }
    }
  });

  it('hides enemy names until the floor is known', () => {
    const unknown = skipClimb(startClimb(makeState(trio(), 6), setupOf(1, trioSlots, 'ana')));
    const text = unknown.log.map((l) => l.text).join('\n');
    expect(text).not.toMatch(/Drip \d|Sounder/);
    expect(text).toMatch(/a shape|something tall/i);
    const known = skipClimb(startClimb(makeState(trio(), 6, { floorsKnown: [1] }), setupOf(1, trioSlots, 'ana')));
    expect(known.log.map((l) => l.text).join('\n')).toMatch(/Drip \d/);
  });

  it('gives strikes an angry face', () => {
    const c = skipClimb(startClimb(makeState(trio(), 9), setupOf(1, trioSlots, 'ana')));
    const hits = c.log.filter((l) => l.kind === 'strike' && !l.text.includes('misses'));
    expect(hits.length).toBeGreaterThan(0);
    for (const l of hits) expect(l.expression).toBe('angry');
  });
});

describe('moves', () => {
  it('gives every role a basic move strong enough not to stall', () => {
    for (const role of Object.keys(MOVES) as Role[]) {
      expect(MOVES[role].length).toBeGreaterThanOrEqual(2);
      if (role !== 'medic') expect(MOVES[role][0].power).toBeGreaterThanOrEqual(1.8);
    }
  });
});
