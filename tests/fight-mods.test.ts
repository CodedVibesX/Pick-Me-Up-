// The numbers a fight reads from hallmarks and from Low Mood. The real hallmark table is empty and nobody has Low Mood
// yet, so this file puts a made up table in place of the real one and says by hand who holds what. Each of the 16
// numbers is shown acting in a real fight, and the same fight with the number at 0 is the same as before.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HallmarkDef, HeroMod, PartyMod } from '../src/data/hallmarks';
import { HERO_MODS, PARTY_MODS } from '../src/data/hallmarks';
import { concludeClimb, markFlag, saveChance, rollDeathCheck, skipClimb, startClimb, stepClimb } from '../src/engine/combat';
import { fightModsOf, heroMod, partyModsOf, partyMod } from '../src/engine/fightMods';
import { ENEMIES, floorByNumber } from '../src/engine/floors';
import { seedRng } from '../src/engine/rng';
import type { ClimbSetup, ClimbState, GameState, HeroState } from '../src/engine/types';
import { giant, hall, makeHero, runClimb, setupOf } from './helpers';

// The test copy of the table, who holds what, and who has Low Mood. The mocks below read these.
const fake = vi.hoisted(() => ({
  table: [] as HallmarkDef[],
  marks: {} as Record<string, string[]>,
  low: [] as string[],
}));

vi.mock('../src/data/hallmarks', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/data/hallmarks')>();
  return { ...real, HALLMARKS: fake.table };
});
vi.mock('../src/engine/hallmarks', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/engine/hallmarks')>();
  return { ...real, hallmarksOf: (_s: GameState, h: HeroState) => fake.marks[h.id] ?? [] };
});
vi.mock('../src/engine/mood', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/engine/mood')>();
  // Who has Low Mood is said by hand, and the rule still waits for its own floor, as the real one does.
  return { ...real, lowInFight: (s: GameState, h: HeroState) => s.highestFloor >= real.LOW_MOOD_FLOOR && fake.low.includes(h.id) };
});

vi.setConfig({ testTimeout: 60_000 });

const lineOf = (id: string) => `{name} feels the ${id} at work.`;
const said = (name: string, id: string) => `${name} feels the ${id} at work.`;

function mark(id: string, extra: Partial<HallmarkDef> = {}): HallmarkDef {
  return { id, name: id, what: 'A made up hallmark for the tests.', line: lineOf(id), ...extra };
}

/** Puts a made up table in place, with who holds what and who has Low Mood. */
function use(defs: HallmarkDef[], marks: Record<string, string[]> = {}, low: string[] = []): void {
  fake.table.length = 0;
  fake.table.push(...defs);
  fake.marks = marks;
  fake.low = low;
}

beforeEach(() => use([]));

const trio = (extra: Partial<HeroState> = {}) => [makeHero('ana', 'front', 3, extra), makeHero('bo', 'back', 3), makeHero('cy', 'medic', 3)];
const trioSlots = ['ana', '', 'bo', 'cy', ''];

/** A game in the Hall where floor 6 is cleared, so hallmarks are awake. */
function awakeGame(roster: HeroState[], seed: number, extra: Partial<GameState> = {}): GameState {
  return hall(roster, seed, { highestFloor: 6, ...extra });
}

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

/** A climb with every number and every note of hallmarks taken out. */
function stripped(c: ClimbState): ClimbState {
  const out = clone(c);
  for (const h of out.heroes) {
    delete h.marks;
    delete h.marksUsed;
  }
  for (const k of Object.keys(out.scratch)) if (/^h\d+_m_|^p_/.test(k)) delete out.scratch[k];
  return out;
}

/** The number in the first line in which this hero deals a blow, from the round given on. */
function firstBlow(c: ClimbState, id: string, from = 1): number | null {
  for (const l of c.log) {
    if (l.round < from || l.actor !== id || (l.kind !== 'strike' && l.kind !== 'skill')) continue;
    const m = /for (\d+)\./.exec(l.text);
    if (m) return Number(m[1]);
  }
  return null;
}

/** The number in the first line in which this hero is hurt. */
function firstHurt(c: ClimbState, id: string): number | null {
  for (const l of c.log) {
    if (l.kind !== 'hurt' || l.actor !== id) continue;
    const m = /(?:for|takes) (\d+)\./.exec(l.text);
    if (m) return Number(m[1]);
  }
  return null;
}

const count = (c: ClimbState, text: string) => c.log.filter((l) => l.text === text).length;

/** Plays a climb to its end, through every pause. */
function toEnd(c: ClimbState): ClimbState {
  let x = c;
  for (let guard = 0; !x.done && guard < 200; guard++) x = x.pause ? stepClimb(x) : skipClimb(x);
  return x;
}

/** The floor to show each number on, and the party to send there. */
function floorFor(name: HeroMod | PartyMod): number {
  if (name === 'seeDark') return 7;
  if (name === 'steepEase') return 13;
  if (name === 'floodEase') return 11;
  if (name === 'breakHeal' || name === 'chargeCut' || name === 'chargeEase') return 10;
  return 1;
}

describe('the numbers at 0 change nothing', () => {
  for (const name of [...HERO_MODS, ...PARTY_MODS]) {
    it(`${name} at 0 plays the same fight as no hallmark at all`, () => {
      const scope = (HERO_MODS as string[]).includes(name) ? 'hero' : 'party';
      const floor = floorFor(name);
      const roster = () => [giant('ana'), giant('bo', 'back'), giant('cy', 'medic')];
      for (const seed of [1, 2, 3]) {
        use([]);
        const plain = toEnd(startClimb(awakeGame(roster(), seed), setupOf(floor, trioSlots, 'ana')));
        use([mark('zero', { [scope]: { [name]: 0 } })], { ana: ['zero'], bo: ['zero'], cy: ['zero'] });
        const zero = toEnd(startClimb(awakeGame(roster(), seed), setupOf(floor, trioSlots, 'ana')));
        expect(zero.heroes[0].marks).toEqual(['zero']);
        expect(stripped(zero)).toEqual(plain);
      }
    });
  }

  it('a climb with none of the new keys reads every number as 0', () => {
    const c = startClimb(hall(trio(), 1), setupOf(1, trioSlots, 'ana'));
    expect(Object.keys(c.scratch).filter((k) => /^h\d+_m_|^p_/.test(k))).toEqual([]);
    expect(c.heroes.some((h) => 'marks' in h || 'marksUsed' in h)).toBe(false);
    for (const k of HERO_MODS) expect(heroMod(c, 0, k)).toBe(0);
    for (const k of PARTY_MODS) expect(partyMod(c, k)).toBe(0);
  });

  it('a climb holding every key at 0 plays the same as one with no keys', () => {
    for (const floor of [1, 7, 10, 11, 13]) {
      const state = hall([giant('ana'), giant('bo', 'back'), giant('cy', 'medic')], 4);
      const plain = startClimb(state, setupOf(floor, trioSlots, 'ana'));
      const zeros = clone(plain);
      zeros.heroes.forEach((_, i) => {
        for (const k of HERO_MODS) zeros.scratch[`h${i}_m_${k}`] = 0;
      });
      for (const k of PARTY_MODS) {
        zeros.scratch[`p_${k}`] = 0;
        zeros.scratch[`p_${k}_by`] = 1;
      }
      expect(stripped(toEnd(zeros))).toEqual(toEnd(plain));
    }
  });

  it('a climb saved without the new keys plays on unchanged, whatever the hallmarks say now', () => {
    const roster = () => trio();
    for (const seed of [1, 2, 3, 4]) {
      use([]);
      let c = startClimb(awakeGame(roster(), seed), setupOf(1, trioSlots, 'ana'));
      c = stepClimb(stepClimb(c));
      const plain = toEnd(c);
      // Later the hallmarks wake and everyone has Low Mood. A fight under way does not hear of it.
      use([mark('soft', { hero: { soft: 5, takenCut: 50 }, party: { limitPlus: 4 } })], { ana: ['soft'], bo: ['soft'], cy: ['soft'] }, ['ana', 'bo', 'cy']);
      expect(toEnd(c)).toEqual(plain);
    }
  });

  it('nothing acts before floor 6 is cleared', () => {
    for (const seed of [1, 2, 3]) {
      use([]);
      const plain = toEnd(startClimb(hall(trio(), seed, { highestFloor: 5 }), setupOf(1, trioSlots, 'ana')));
      use([mark('all', { hero: { soft: 5, outPlus: 50, takenCut: 50, firstPlus: 1, deathPlus: 20 }, party: { limitPlus: 3, savePlus: 20 } })], { ana: ['all'], bo: ['all'] }, ['cy']);
      const asleep = toEnd(startClimb(hall(trio(), seed, { highestFloor: 5 }), setupOf(1, trioSlots, 'ana')));
      // Not even the ids are kept.
      expect(asleep).toEqual(plain);
    }
  });
});

describe('each number acts', () => {
  it('soft takes tenths off the holder\'s own blows', () => {
    use([]);
    const plain = startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana'));
    const a = firstBlow(toEnd(plain), 'ana')!;
    use([mark('soft', { hero: { soft: 5 } })], { ana: ['soft'] });
    const soft = toEnd(startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana')));
    expect(a).toBeGreaterThan(2);
    expect(firstBlow(soft, 'ana')!).toBeLessThan(a);
    expect(soft.scratch.h0_m_soft).toBe(5);
  });

  it('outPlus adds hundredths to the holder\'s own blows', () => {
    use([]);
    const a = firstBlow(toEnd(startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana'))), 'ana')!;
    use([mark('plus', { hero: { outPlus: 50 } })], { ana: ['plus'] });
    const plus = toEnd(startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana')));
    expect(firstBlow(plus, 'ana')!).toBeGreaterThan(a);
    expect(count(plus, said('Ana', 'plus'))).toBe(1);
  });

  it('holdBack keeps the holder out of a Focus order, and the log says so once', () => {
    let off = 0;
    let offPlain = 0;
    for (let seed = 1; seed <= 30; seed++) {
      for (const held of [false, true]) {
        use([mark('back', { hero: { holdBack: 1 } })], held ? { ana: ['back'] } : {});
        const c = startClimb(awakeGame(trio(), seed), setupOf(1, trioSlots, 'ana'));
        const focus = c.enemies[0].key;
        const after = stepClimb(c, { type: 'focus', enemy: focus });
        const astray = after.log.filter((l) => l.round === 1 && l.actor === 'ana' && (l.kind === 'strike' || l.kind === 'skill') && l.target && l.target !== focus).length;
        if (held) {
          off += astray;
          expect(count(after, 'Ana holds back.')).toBe(1);
          expect(count(after, 'Bo holds back.')).toBe(0);
          expect(count(after, said('Ana', 'back'))).toBe(1);
        } else {
          offPlain += astray;
          expect(count(after, 'Ana holds back.')).toBe(0);
        }
      }
    }
    expect(offPlain).toBe(0);
    expect(off).toBeGreaterThan(0);
  });

  it('takenCut takes hundredths off blows the holder takes', () => {
    use([]);
    const a = firstHurt(toEnd(startClimb(awakeGame(trio(), 2), setupOf(1, trioSlots, 'ana'))), 'ana')!;
    use([mark('hide', { hero: { takenCut: 60 } })], { ana: ['hide'] });
    const cut = toEnd(startClimb(awakeGame(trio(), 2), setupOf(1, trioSlots, 'ana')));
    expect(a).toBeGreaterThan(2);
    expect(firstHurt(cut, 'ana')!).toBeLessThan(a);
  });

  /** Floor 10 played to the keeper's heavy blow in the second stage, with blows too weak to end it first. */
  function toHeavyBlow(state: GameState, setup: ClimbSetup): ClimbState {
    let c = startClimb(state, setup);
    for (let guard = 0; c.pause !== 'break' && !c.done && guard < 50; guard++) c = skipClimb(c);
    expect(c.pause).toBe('break');
    c = clone(c);
    c.heroes.forEach((_, i) => {
      c.scratch[`h${i}_str`] = 1;
      c.scratch[`h${i}_int`] = 1;
      c.scratch[`h${i}_sta`] = 20;
    });
    for (let guard = 0; c.pause !== 'charge' && !c.done && guard < 50; guard++) c = c.pause ? stepClimb(c) : skipClimb(c);
    expect(c.pause).toBe('charge');
    return stepClimb(c);
  }

  /** What each hero took from the heavy blow, by name. */
  function heavyTaken(c: ClimbState): Record<string, number> {
    const lands = c.log.findIndex((l) => l.text === ENEMIES.capstone.charge!.lands);
    expect(lands).toBeGreaterThan(0);
    const out: Record<string, number> = {};
    for (const l of c.log.slice(lands + 1)) {
      // A hallmark's own line may come between two hurt lines.
      if (l.text.endsWith('at work.')) continue;
      const m = /^(\w+) takes (\d+)\./.exec(l.text);
      if (l.kind !== 'hurt' || !m) break;
      out[m[1]] = Number(m[2]);
    }
    return out;
  }

  const bossRoster = () => [giant('ana'), giant('bo', 'back'), giant('cy', 'medic')];

  it('chargeCut takes hundredths off a keeper\'s heavy blow on the holder alone', () => {
    use([]);
    const plain = heavyTaken(toHeavyBlow(awakeGame(bossRoster(), 3), setupOf(10, trioSlots, 'ana')));
    use([mark('brace', { hero: { chargeCut: 50 } })], { ana: ['brace'] });
    const end = toHeavyBlow(awakeGame(bossRoster(), 3), setupOf(10, trioSlots, 'ana'));
    const cut = heavyTaken(end);
    expect(plain.Ana).toBeGreaterThan(2);
    expect(cut.Ana).toBeLessThan(plain.Ana);
    expect(cut.Bo).toBe(plain.Bo);
    expect(count(end, said('Ana', 'brace'))).toBe(1);
  });

  it('chargeEase takes hundredths off a keeper\'s heavy blow for everyone while its giver stands', () => {
    use([]);
    const plain = heavyTaken(toHeavyBlow(awakeGame(bossRoster(), 3), setupOf(10, trioSlots, 'ana')));
    use([mark('shield', { party: { chargeEase: 50 } })], { bo: ['shield'] });
    const end = toHeavyBlow(awakeGame(bossRoster(), 3), setupOf(10, trioSlots, 'ana'));
    const cut = heavyTaken(end);
    for (const name of ['Ana', 'Bo', 'Cy']) expect(cut[name]).toBeLessThan(plain[name]);
    expect(count(end, said('Bo', 'shield'))).toBe(1);
  });

  it('healPlus adds hundredths to the holder\'s heals', () => {
    const hurt = (c: ClimbState) => {
      const x = clone(c);
      x.heroes[0].hp = 1;
      return x;
    };
    const heal = (c: ClimbState) => {
      const l = c.log.find((x) => x.actor === 'cy' && x.kind === 'skill' && /mends/.test(x.text));
      return l ? Number(/for (\d+)\./.exec(l.text)![1]) : null;
    };
    use([]);
    const plain = heal(toEnd(hurt(startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana')))));
    use([mark('hands', { hero: { healPlus: 50 } })], { cy: ['hands'] });
    const more = heal(toEnd(hurt(startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana')))));
    expect(plain).not.toBeNull();
    expect(more!).toBeGreaterThan(plain!);
  });

  it('firstPlus puts the holder before everyone in the first round of a stage', () => {
    const slow = () => trio({ stats: { strength: 20, intelligence: 5, stamina: 20, agility: 0 } });
    const firstMover = (c: ClimbState) => c.log.find((l) => l.round === 1 && (l.kind === 'strike' || l.kind === 'skill' || l.kind === 'hurt'))!;
    for (const seed of [1, 2, 3]) {
      use([]);
      const plain = stepClimb(startClimb(awakeGame(slow(), seed), setupOf(1, trioSlots, 'ana')));
      expect(firstMover(plain).kind === 'strike' && firstMover(plain).actor === 'ana').toBe(false);
      use([mark('quick', { hero: { firstPlus: 1 } })], { ana: ['quick'] });
      const quick = stepClimb(startClimb(awakeGame(slow(), seed), setupOf(1, trioSlots, 'ana')));
      expect(firstMover(quick).actor).toBe('ana');
      expect(['strike', 'skill']).toContain(firstMover(quick).kind);
      expect(count(quick, said('Ana', 'quick'))).toBe(1);
    }
  });

  /** A finished climb on floor 1 with these heroes down, its dice set to this seed. */
  function downed(state: GameState, ids: string[], seed: number): ClimbState {
    const c = clone(startClimb(state, setupOf(1, trioSlots, 'bo')));
    for (const h of c.heroes) if (ids.includes(h.id)) {
      h.hp = 0;
      h.downed = true;
    }
    c.round = 1;
    c.done = true;
    c.rng = seedRng(seed);
    return c;
  }

  const base = saveChance({ medicStanding: true, bond: 0, tactic: 'steady' });
  const seedWhereOnlyPlusSaves = (plus: number) => {
    for (let s = 1; s < 5000; s++) {
      if (!rollDeathCheck('ana', base, seedRng(s))[0].survived && rollDeathCheck('ana', base + plus, seedRng(s))[0].survived) return s;
    }
    throw new Error('no seed');
  };

  it('deathPlus adds points to the holder\'s own death save', () => {
    const seed = seedWhereOnlyPlusSaves(30);
    use([]);
    const plain = concludeClimb(awakeGame(trio(), 1), downed(awakeGame(trio(), 1), ['ana'], seed));
    expect(plain.checks[0]).toEqual(rollDeathCheck('ana', base, seedRng(seed))[0]);
    use([mark('grit', { hero: { deathPlus: 30 } })], { ana: ['grit'] });
    const state = awakeGame(trio(), 1);
    const out = concludeClimb(state, downed(state, ['ana'], seed));
    expect(out.checks[0]).toEqual(rollDeathCheck('ana', base + 30, seedRng(seed))[0]);
    expect(out.checks[0].survived).toBe(true);
    expect(out.marks).toEqual([{ heroId: 'ana', id: 'grit' }]);
  });

  it('savePlus adds points to each downed ally\'s save, only if its giver stands at the end', () => {
    const seed = seedWhereOnlyPlusSaves(30);
    use([mark('vigil', { party: { savePlus: 30 } })], { bo: ['vigil'] });
    const state = awakeGame(trio(), 1);
    const out = concludeClimb(state, downed(state, ['ana'], seed));
    expect(out.checks[0]).toEqual(rollDeathCheck('ana', base + 30, seedRng(seed))[0]);
    expect(out.marks).toEqual([{ heroId: 'bo', id: 'vigil' }]);
    // With the giver down as well, nothing is added.
    const both = concludeClimb(state, downed(state, ['ana', 'bo'], seed));
    expect(both.checks[0]).toEqual(rollDeathCheck('ana', base, seedRng(seed))[0]);
    expect(both.marks).toBeUndefined();
  });

  it('seeDark lifts the dark rule while its giver stands', () => {
    const roster = () => [giant('ana'), giant('bo', 'back'), giant('cy', 'medic')];
    const heroFirst = (c: ClimbState) => {
      const l = c.log.find((x) => x.round === 1 && (x.kind === 'strike' || x.kind === 'skill' || x.kind === 'hurt' || (x.kind === 'scene' && x.actor && !['ana', 'bo', 'cy'].includes(x.actor))));
      return l!.kind === 'strike' || l!.kind === 'skill';
    };
    for (const seed of [1, 2, 3]) {
      use([]);
      const plain = stepClimb(startClimb(awakeGame(roster(), seed), setupOf(7, trioSlots, 'ana')));
      expect(heroFirst(plain)).toBe(false);
      use([mark('eyes', { party: { seeDark: 1 } })], { bo: ['eyes'] });
      const seen = stepClimb(startClimb(awakeGame(roster(), seed), setupOf(7, trioSlots, 'ana')));
      expect(heroFirst(seen)).toBe(true);
      expect(count(seen, said('Bo', 'eyes'))).toBe(1);
    }
  });

  it('steepEase brings everyone in at full health on a steep floor', () => {
    use([]);
    const plain = startClimb(awakeGame(trio(), 1), setupOf(13, trioSlots, 'ana'));
    expect(plain.heroes.every((h) => h.hp < h.maxHp)).toBe(true);
    use([mark('legs', { party: { steepEase: 1 } })], { cy: ['legs'] });
    const eased = startClimb(awakeGame(trio(), 1), setupOf(13, trioSlots, 'ana'));
    expect(eased.heroes.every((h) => h.hp === h.maxHp)).toBe(true);
    expect(count(eased, said('Cy', 'legs'))).toBe(1);
    // On a floor that is not steep it does nothing, and says nothing.
    const flat = startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana'));
    expect(count(flat, said('Cy', 'legs'))).toBe(0);
  });

  it('floodEase takes a sixth of each heal in the water, not three tenths', () => {
    const hurt = (c: ClimbState) => {
      const x = clone(c);
      x.heroes[0].hp = 1;
      return x;
    };
    const heal = (c: ClimbState) => {
      const l = c.log.find((x) => x.actor === 'cy' && x.kind === 'skill' && /mends/.test(x.text));
      return Number(/for (\d+)\./.exec(l!.text)![1]);
    };
    use([]);
    const plain = heal(toEnd(hurt(startClimb(awakeGame(trio(), 1), setupOf(11, trioSlots, 'ana')))));
    use([mark('dry', { party: { floodEase: 1 } })], { bo: ['dry'] });
    const end = toEnd(hurt(startClimb(awakeGame(trio(), 1), setupOf(11, trioSlots, 'ana'))));
    expect(heal(end)).toBeGreaterThan(plain);
    expect(count(end, said('Bo', 'dry'))).toBe(1);
  });

  it('limitPlus adds rounds to each stage\'s limit, and the told count says so', () => {
    use([mark('long', { party: { limitPlus: 2 } })], { ana: ['long'] });
    const six = startClimb(awakeGame(trio(), 1), setupOf(6, trioSlots, 'ana'));
    expect(six.scratch.limit).toBe(floorByNumber(6)!.maxRounds + 2);
    expect(count(six, `The party can stay ${floorByNumber(6)!.maxRounds + 2} rounds here. Then it has to fall back.`)).toBe(1);
    expect(count(six, said('Ana', 'long'))).toBe(1);
    // The second stage of a boss floor gets the rounds too.
    let c = startClimb(awakeGame([giant('ana'), giant('bo', 'back'), giant('cy', 'medic')], 2), setupOf(10, trioSlots, 'ana'));
    for (let guard = 0; c.pause !== 'break' && guard < 50; guard++) c = skipClimb(c);
    expect(c.scratch.limit).toBe(floorByNumber(10)!.second!.maxRounds + 2);
    expect(count(c, said('Ana', 'long'))).toBe(1);
  });

  it('breakHeal gives the most hurt one standing part of their health back at the break', () => {
    const atBreak = (seed: number) => {
      let c = clone(startClimb(awakeGame([giant('ana'), giant('bo', 'back'), giant('cy', 'medic')], seed), setupOf(10, trioSlots, 'ana')));
      c.heroes[0].hp = Math.floor(c.heroes[0].maxHp / 3);
      for (let guard = 0; c.pause !== 'break' && guard < 50; guard++) c = skipClimb(c);
      return c;
    };
    use([]);
    const plain = atBreak(1);
    use([mark('rest', { party: { breakHeal: 20 } })], { cy: ['rest'] });
    const healed = atBreak(1);
    const a = plain.heroes[0];
    expect(healed.heroes[0].hp).toBe(Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.2)));
    expect(count(healed, said('Cy', 'rest'))).toBe(1);
  });

  it('noLow lifts Low Mood from the whole party', () => {
    use([mark('cheer', { party: { noLow: 1 } })], {}, ['ana']);
    const low = startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana'));
    expect(count(low, 'Ana has little heart today.')).toBe(1);
    expect(low.scratch.h0_m_soft).toBe(1);
    expect(low.scratch.h0_m_holdBack).toBe(1);
    use([mark('cheer', { party: { noLow: 1 } })], { cy: ['cheer'] }, ['ana']);
    const lifted = startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana'));
    expect(count(lifted, 'Ana has little heart today.')).toBe(0);
    expect(heroMod(lifted, 0, 'soft')).toBe(0);
    expect(heroMod(lifted, 0, 'holdBack')).toBe(0);
    expect(count(lifted, said('Cy', 'cheer'))).toBe(1);
  });
});

describe('Low Mood in the fight', () => {
  it('a hero with Low Mood fights a tenth softer, holds back from a Focus, and the log says so', () => {
    use([]);
    const plain = toEnd(startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana')));
    use([], {}, ['ana']);
    const c = startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana'));
    expect(c.log.filter((l) => l.text === 'Ana has little heart today.' && l.actor === 'ana' && l.round === 0)).toHaveLength(1);
    expect(firstBlow(toEnd(c), 'ana')!).toBeLessThan(firstBlow(plain, 'ana')!);
    const focus = stepClimb(c, { type: 'focus', enemy: c.enemies[0].key });
    expect(count(focus, 'Ana holds back.')).toBe(1);
    // Low Mood is no hallmark: nothing is noted and nothing goes on the card.
    expect(focus.heroes[0].marksUsed).toBeUndefined();
  });
});

describe('the line, the note and the card', () => {
  it('a hallmark\'s line comes once in a climb, and its holder keeps a note of it', () => {
    use([mark('soft', { hero: { soft: 3 } })], { ana: ['soft'] });
    const end = toEnd(startClimb(awakeGame([giant('ana'), giant('bo', 'back'), giant('cy', 'medic')], 1), setupOf(6, trioSlots, 'ana')));
    expect(end.log.filter((l) => (l.kind === 'strike' || l.kind === 'skill') && l.actor === 'ana').length).toBeGreaterThan(1);
    expect(count(end, said('Ana', 'soft'))).toBe(1);
    expect(end.heroes[0].marksUsed).toEqual(['soft']);
    expect(end.heroes[1].marksUsed).toBeUndefined();
  });

  it('the card lists a hallmark that acted once, and not again once the save has seen it', () => {
    use([mark('soft', { hero: { soft: 3 } }), mark('idle', { hero: { deathPlus: 5 } })], { ana: ['soft', 'idle'] });
    const state = awakeGame([giant('ana'), giant('bo', 'back'), giant('cy', 'medic')], 1);
    const end = toEnd(startClimb(state, setupOf(6, trioSlots, 'ana')));
    expect(end.heroes[0].marks).toEqual(['soft', 'idle']);
    // Nobody went down, so the second never acted.
    expect(end.heroes.every((h) => !h.downed)).toBe(true);
    expect(concludeClimb(state, end).marks).toEqual([{ heroId: 'ana', id: 'soft' }]);
    const seen = { ...state, flags: [...state.flags, markFlag('ana', 'soft')] };
    expect(concludeClimb(seen, end).marks).toBeUndefined();
    expect(markFlag('ana', 'soft')).toBe('mark.ana.soft');
  });

  it('the card lists every skill used at least once, and leaves the field out when none was', () => {
    use([]);
    const state = awakeGame(trio(), 1);
    const end = toEnd(startClimb(state, setupOf(1, trioSlots, 'ana')));
    expect(end.heroes.every((h) => (h.skills ?? []).length === 0)).toBe(true);
    expect('used' in concludeClimb(state, end)).toBe(false);
    const used = clone(end);
    used.heroes[1].skills = [{ id: 'x_one', rank: 1, hidden: false, used: 2 }, { id: 'x_two', rank: 1, hidden: false, used: 0 }];
    expect(concludeClimb(state, used).used).toEqual([{ heroId: 'bo', skillId: 'x_one' }]);
  });
});

describe('the stones of floor 6', () => {
  const party = () => [giant('ana'), giant('bo', 'back'), giant('cy', 'medic')];

  it('the first clear of floor 6 pays one stone of each kind into the purse', () => {
    expect(floorByNumber(6)!.stones).toBe(1);
    const s = runClimb(hall(party(), 1, { highestFloor: 5 }), setupOf(6, trioSlots, 'ana'));
    expect(s.lastResult!.outcome.firstClear).toBe(true);
    expect(s.lastResult!.outcome.stones).toEqual({ ember: 1, tide: 1, gale: 1 });
    expect(s.stones).toEqual({ ember: 1, tide: 1, gale: 1 });
  });

  it('a second clear of floor 6 and a first clear of floor 5 pay none', () => {
    const again = runClimb(hall(party(), 1, { highestFloor: 6 }), setupOf(6, trioSlots, 'ana'));
    expect(again.lastResult!.outcome.cleared).toBe(true);
    expect('stones' in again.lastResult!.outcome).toBe(false);
    expect(again.stones).toEqual({ ember: 0, tide: 0, gale: 0 });
    const five = runClimb(hall(party(), 1, { highestFloor: 4 }), setupOf(5, trioSlots, 'ana'));
    expect(five.lastResult!.outcome.firstClear).toBe(true);
    expect('stones' in five.lastResult!.outcome).toBe(false);
  });
});

describe('building the numbers', () => {
  const floor1 = floorByNumber(1)!;
  const floor7 = floorByNumber(7)!;
  const ana = makeHero('ana', 'front', 3);

  it('fightModsOf gives nothing at all before floor 6 is cleared', () => {
    use([], { ana: ['a'] }, ['ana']);
    const table = [mark('a', { hero: { soft: 2 } })];
    expect(fightModsOf(hall([ana], 1, { highestFloor: 5 }), ana, floor1, 0, table)).toEqual({ hero: {}, party: {}, low: false, marks: [] });
    expect(fightModsOf(hall([ana], 1, { highestFloor: 6 }), ana, floor1, 0, table)).toEqual({ hero: { soft: 2 }, party: {}, low: true, marks: ['a'] });
  });

  it('fightModsOf honours the floor rule and the front row, and adds numbers up', () => {
    const table = [
      mark('night', { onRule: 'dark', hero: { outPlus: 10 }, party: { seeDark: 1 } }),
      mark('wall', { inFront: true, hero: { takenCut: 20 }, party: { limitPlus: 1 } }),
      mark('more', { hero: { takenCut: 5 } }),
    ];
    use([], { ana: ['night', 'wall', 'more'] });
    const state = hall([ana], 1, { highestFloor: 6 });
    expect(fightModsOf(state, ana, floor1, 0, table)).toEqual({ hero: { takenCut: 25 }, party: { limitPlus: 1 }, low: false, marks: ['night', 'wall', 'more'] });
    expect(fightModsOf(state, ana, floor7, 0, table).party).toEqual({ seeDark: 1, limitPlus: 1 });
    // From the back row the front row numbers of the holder are left out; the party's are not.
    expect(fightModsOf(state, ana, floor1, 2, table)).toEqual({ hero: { takenCut: 5 }, party: { limitPlus: 1 }, low: false, marks: ['night', 'wall', 'more'] });
  });

  it('a party number does not add up between two givers: the larger holds, from the first who gives it', () => {
    const table = [mark('one', { party: { limitPlus: 1 } }), mark('two', { party: { limitPlus: 3 } })];
    use([], { ana: ['one'], bo: ['two'], cy: ['two'] });
    const roster = trio();
    const state = hall(roster, 1, { highestFloor: 6 });
    const mods = partyModsOf(state, roster.map((hero, k) => ({ hero, slot: [0, 2, 3][k] })), floor1, table);
    expect(mods.scratch).toEqual({ p_limitPlus: 3, p_limitPlus_by: 2 });
    expect(mods.lifted).toBe(-1);
  });

  it('a party number holds only while its giver stands, but steepEase and noLow hold anyway', () => {
    use([mark('all', { party: { chargeEase: 20, steepEase: 1, noLow: 1 } })], { bo: ['all'] });
    const c = clone(startClimb(awakeGame(trio(), 1), setupOf(1, trioSlots, 'ana')));
    expect(partyMod(c, 'chargeEase')).toBe(20);
    c.heroes[1].downed = true;
    expect(partyMod(c, 'chargeEase')).toBe(0);
    expect(partyMod(c, 'steepEase')).toBe(1);
    expect(partyMod(c, 'noLow')).toBe(1);
    expect(partyMod(c, 'seeDark')).toBe(0);
  });
});
