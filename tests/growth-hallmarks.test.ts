// Hallmarks: the table, who holds what, the offers, the picks, the repair, and each hallmark of the 12 through the
// real fight. No mocks here: the real table and the real rules.

import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { HALLMARKS, HERO_MODS, PARTY_MODS, type HallmarkDef } from '../src/data/hallmarks';
import { SKILL_PLAY } from '../src/data/skills';
import { concludeClimb, markFlag, rollDeathCheck, saveChance, skipClimb, startClimb, stepClimb } from '../src/engine/combat';
import { loadGame, saveGame, step } from '../src/engine/game';
import {
  HALLMARK_FLOOR, OFFER_SIZE, afterClimbMarks, awake, drawOffer, hallmarkAct, hallmarksOf, heldBy, isShown, noStrain,
  ownHallmark, ownOf, repairHallmarks, runEase, shownFlag, slotsOf,
} from '../src/engine/hallmarks';
import { floorByNumber } from '../src/engine/floors';
import { seedRng } from '../src/engine/rng';
import type { ClimbOutcome, ClimbSetup, ClimbState, GameState, HeroState, Role } from '../src/engine/types';
import { hall, makeHero, setupOf } from './helpers';

const WRITTEN = CAST.slice(0, 12);
const def = (id: string) => HALLMARKS.find((d) => d.id === id)!;
const own = (heroId: string) => HALLMARKS.find((d) => d.own === heroId)!;
const GIANT = { strength: 90, intelligence: 90, stamina: 200, agility: 30 };

/** A named climber born at this star, strong enough to live through any floor. */
function born(id: string, role: Role, star = 4, extra: Partial<HeroState> = {}): HeroState {
  return makeHero(id, role, star, { stats: { ...GIANT }, ...extra });
}

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

/** Plays a climb to its end, through every pause. */
function toEnd(c: ClimbState): ClimbState {
  let x = c;
  for (let guard = 0; !x.done && guard < 300; guard++) x = x.pause ? stepClimb(x) : skipClimb(x);
  return x;
}

const count = (c: ClimbState, text: string) => c.log.filter((l) => l.text === text).length;
const lineFor = (id: string, name: string) => def(id).line.replace('{name}', name);

/** Hallmarks are awake at the first and asleep at the second; nothing else differs between the two. */
const AWAKE = 20;
const ASLEEP = HALLMARK_FLOOR - 1;

/** Folds a finished climb into the game as the result card does. */
function conclude(state: GameState, c: ClimbState): GameState {
  return step({ ...state, climb: c }, { type: 'climbConclude' });
}

// ----- the table -------------------------------------------------------------

describe('the table of hallmarks', () => {
  const FLAGS = new Set(['holdBack', 'firstPlus', 'seeDark', 'steepEase', 'noLow', 'floodEase']);
  const LORE = /\b(prop|press|leak|plinth|warden|master|tower|island|hallmark|tempering|binding|vision|town|village|sea)\b/i;

  it('has unique ids, and a name, a what and a line for each', () => {
    expect(new Set(HALLMARKS.map((d) => d.id)).size).toBe(HALLMARKS.length);
    for (const d of HALLMARKS) {
      expect(d.id).toMatch(/^[a-z_]+$/);
      expect(d.name.length, d.id).toBeGreaterThan(2);
      expect(d.what, d.id).toMatch(/\.$/);
      expect(d.line, d.id).toContain('{name}');
    }
  });

  it('gives each of the 12 exactly one of their own, on a real cast id, and nobody else one', () => {
    expect(WRITTEN.map((h) => h.id)).toEqual(['hesper', 'tobin', 'mave', 'vida', 'ambrose', 'joss', 'kit', 'noemi', 'pella', 'everard', 'fergus', 'wenna']);
    for (const h of WRITTEN) expect(HALLMARKS.filter((d) => d.own === h.id), h.id).toHaveLength(1);
    const owners = HALLMARKS.filter((d) => d.own).map((d) => d.own!);
    expect(owners).toHaveLength(12);
    for (const o of owners) expect(WRITTEN.some((h) => h.id === o), o).toBe(true);
  });

  it('has each of the 12 answer a different rule of the game', () => {
    const rule = (d: HallmarkDef) => d.outside ?? d.onRule ?? Object.keys({ ...d.party, ...d.hero })[0];
    const rules = HALLMARKS.filter((d) => d.own).map(rule);
    expect(new Set(rules).size).toBe(12);
  });

  it('has about six that anyone can be offered, three of them cutting both ways, and a heal one for medics alone', () => {
    const anyone = HALLMARKS.filter((d) => !d.own);
    expect(anyone.length).toBeGreaterThanOrEqual(5);
    expect(anyone.length).toBeLessThanOrEqual(8);
    const costs = (d: HallmarkDef) => Object.values(d.hero ?? {}).some((v) => v! < 0) || (d.hero?.holdBack ?? 0) > 0;
    const gains = (d: HallmarkDef) => Object.entries(d.hero ?? {}).some(([k, v]) => k !== 'holdBack' && v! > 0);
    expect(anyone.filter((d) => costs(d) && gains(d))).toHaveLength(3);
    expect(def('kind_hands').roles).toEqual(['medic']);
    // They act only through the numbers a hero has, and never on anyone's death.
    for (const d of anyone) {
      expect(d.party, d.id).toBeUndefined();
      expect(d.outside, d.id).toBeUndefined();
      expect(d.hero?.deathPlus, d.id).toBeUndefined();
      expect(d.hero?.soft, d.id).toBeUndefined();
    }
  });

  it('keeps every number inside a sane range, and only the death check hallmark touches a save', () => {
    for (const d of HALLMARKS) {
      for (const [k, v] of [...Object.entries(d.hero ?? {}), ...Object.entries(d.party ?? {})]) {
        expect(HERO_MODS.includes(k as never) || PARTY_MODS.includes(k as never), k).toBe(true);
        expect(Number.isInteger(v), `${d.id}.${k}`).toBe(true);
        if (FLAGS.has(k)) expect(v, `${d.id}.${k}`).toBe(1);
        else expect(Math.abs(v!), `${d.id}.${k}`).toBeLessThanOrEqual(d.own ? 20 : 15);
        expect(v, `${d.id}.${k}`).not.toBe(0);
      }
      if (d.ease !== undefined) expect(d.ease).toBeGreaterThan(0);
      if (d.ease !== undefined) expect(d.ease).toBeLessThanOrEqual(10);
    }
    expect(HALLMARKS.filter((d) => d.party?.savePlus || d.hero?.deathPlus).map((d) => d.own)).toEqual(['noemi']);
  });

  it('says its number in every what', () => {
    for (const d of HALLMARKS) {
      const nums = [...Object.entries(d.hero ?? {}), ...Object.entries(d.party ?? {})].filter(([k]) => !FLAGS.has(k)).map(([, v]) => Math.abs(v!));
      if (d.ease) nums.push(d.ease);
      for (const n of nums) expect(d.what, d.id).toMatch(new RegExp(`\\b${n}\\b`));
    }
    expect(def('clean_water').what).toMatch(/1 in 6.*3 in 10/);
  });

  it('has lines with no dash, no name of the hallmark, no lore and no skill\'s own line', () => {
    const skillLines = Object.values(SKILL_PLAY).flatMap((p) => [p.line, p.first ?? '']).filter(Boolean);
    for (const d of HALLMARKS) {
      for (const s of [d.name, d.what, d.line]) {
        expect(s, d.id).not.toMatch(/[–—]/);
        expect(s, d.id).not.toMatch(/[A-Za-z]-[A-Za-z]/);
      }
      expect(d.line.toLowerCase(), d.id).not.toContain(d.name.toLowerCase());
      for (const word of d.name.toLowerCase().split(' ').filter((w) => w.length > 4)) expect(d.line.toLowerCase(), d.id).not.toContain(word);
      expect(d.line, d.id).not.toMatch(LORE);
      expect(d.line, d.id).not.toMatch(/Low Mood|Daily Expedition|Promotion/);
      expect(skillLines).not.toContain(d.line);
    }
  });
});

// ----- who holds what --------------------------------------------------------

describe('a hallmark of one\'s own', () => {
  it('is held from birth by a named hero born at four or five, and by nobody born at three', () => {
    for (const h of WRITTEN) {
      expect(ownHallmark(makeHero(h.id, h.role, 3)), h.id).toBeNull();
      expect(ownHallmark(makeHero(h.id, h.role, 4)), h.id).toBe(own(h.id).id);
      expect(ownHallmark(makeHero(h.id, h.role, 5)), h.id).toBe(own(h.id).id);
      expect(ownOf(h.id)).toBe(own(h.id).id);
    }
  });

  it('follows the birth star, so the three written heroes born above three hold theirs', () => {
    const real = WRITTEN.map((h) => makeHero(h.id, h.role, h.star));
    expect(real.filter((h) => ownHallmark(h)).map((h) => h.id)).toEqual(['everard', 'fergus', 'wenna']);
  });

  it('is never held by a spare hand or a hero the table does not know', () => {
    expect(ownHallmark({ ...makeHero('fergus', 'front', 5), named: false })).toBeNull();
    expect(ownHallmark(makeHero('spare-0001', 'front', 5))).toBeNull();
    expect(ownHallmark(makeHero('stranger', 'front', 5))).toBeNull();
  });

  it('does not change with tempering: the star rises, the birth star does not', () => {
    expect(ownHallmark({ ...makeHero('hesper', 'medic', 3), star: 6 })).toBeNull();
    expect(ownHallmark({ ...makeHero('fergus', 'front', 4), star: 7 })).toBe('narrow_guard');
  });

  it('is never written into the save', () => {
    const g = hall([born('fergus', 'front'), born('wenna', 'caster', 5)], 3, { highestFloor: AWAKE });
    const text = saveGame(g);
    expect(text).not.toContain('narrow_guard');
    expect(text).not.toContain('clean_water');
    const back = loadGame(text)!;
    expect(back).toEqual(loadGame(saveGame(back)));
    expect(back.roster.map((h) => h.hallmarks)).toEqual([[], []]);
    expect(heldBy(back.roster[0])).toEqual(['narrow_guard']);
  });
});

describe('awake or not', () => {
  const fergus = born('fergus', 'front');
  it('wakes when floor 6 is cleared, and not before', () => {
    expect(awake(hall([fergus], 1, { highestFloor: 5 }))).toBe(false);
    expect(awake(hall([fergus], 1, { highestFloor: 6 }))).toBe(true);
    expect(hallmarksOf(hall([fergus], 1, { highestFloor: 5 }), fergus)).toEqual([]);
    expect(hallmarksOf(hall([fergus], 1, { highestFloor: 6 }), fergus)).toEqual(['narrow_guard']);
  });

  it('gives the fight the own one first, then those picked, each once, and none the table does not know', () => {
    const h = { ...fergus, star: 6, hallmarks: ['thick_skin', 'narrow_guard', 'nothing', 'braced'] };
    expect(hallmarksOf(hall([h], 1, { highestFloor: 6 }), h)).toEqual(['narrow_guard', 'thick_skin', 'braced']);
  });

  it('a real fight on floor 5 with born holders plays with no hallmark number, mark or line at all', () => {
    const roster = [born('fergus', 'front'), born('wenna', 'caster', 5), born('tobin', 'back'), born('noemi', 'medic')];
    const c = toEnd(startClimb(hall(roster, 4, { highestFloor: 4 }), setupOf(5, ['fergus', '', 'tobin', 'wenna', 'noemi'], 'fergus')));
    expect(Object.keys(c.scratch).filter((k) => /^h\d+_m_|^p_/.test(k))).toEqual([]);
    expect(c.heroes.some((h) => 'marks' in h || 'marksUsed' in h)).toBe(false);
    const lines = HALLMARKS.map((d) => d.line);
    for (const l of c.log) for (const pattern of lines) expect(l.text).not.toBe(pattern.replace('{name}', l.actor ? c.heroes.find((h) => h.id === l.actor)?.name ?? '' : ''));
    const g = conclude(hall(roster, 4, { highestFloor: 4 }), c);
    expect(g.lastResult!.outcome.marks).toBeUndefined();
  });
});

// ----- the 12 through the real fight ------------------------------------------

describe('the hallmarks of the 12 in the real fight', () => {
  /** Plays the same climb asleep and awake, and the awake one twice more through the result card. */
  function both(roster: HeroState[], seed: number, setup: ClimbSetup, prep: (c: ClimbState) => ClimbState = (c) => c) {
    const asleep = toEnd(prep(clone(startClimb(hall(clone(roster), seed, { highestFloor: ASLEEP }), setup))));
    const state = hall(clone(roster), seed, { highestFloor: AWAKE });
    const woke = toEnd(prep(clone(startClimb(state, setup))));
    return { asleep, woke, state };
  }

  /** The card names it once; once its flag is set, the next card does not. */
  function namedOnce(state: GameState, woke: ClimbState, heroId: string, id: string, again: ClimbState) {
    const after = conclude(state, woke);
    expect(after.lastResult!.outcome.marks).toEqual([{ heroId, id }]);
    expect(after.flags).toContain(markFlag(heroId, id));
    expect(after.flags.filter((f) => f === shownFlag(heroId, id))).toHaveLength(1);
    const second = conclude({ ...after, lastResult: null }, again);
    expect(second.lastResult!.outcome.marks).toBeUndefined();
    expect(second.flags.filter((f) => f === shownFlag(heroId, id))).toHaveLength(1);
  }

  it('Hesper on a dark floor: the party is not blind while she stands', () => {
    const heroFirst = (c: ClimbState) => {
      const l = c.log.find((x) => x.round === 1 && (x.kind === 'strike' || x.kind === 'skill' || x.kind === 'hurt'))!;
      return l.kind !== 'hurt';
    };
    for (const seed of [1, 2, 3]) {
      const setup = setupOf(7, ['ana', '', 'hesper', 'cy', ''], 'ana');
      const roster = [born('ana', 'front', 3), born('hesper', 'medic'), born('cy', 'medic', 3)];
      const asleep = stepClimb(startClimb(hall(clone(roster), seed, { highestFloor: ASLEEP }), setup));
      const state = hall(clone(roster), seed, { highestFloor: AWAKE });
      const woke = stepClimb(startClimb(state, setup));
      expect(heroFirst(asleep)).toBe(false);
      expect(heroFirst(woke)).toBe(true);
      expect(count(woke, 'Hesper smells them in the dark and points.')).toBe(1);
      const end = toEnd(woke);
      expect(count(end, lineFor('dark_sense', 'Hesper'))).toBe(1);
      if (seed === 1) namedOnce(state, end, 'hesper', 'dark_sense', toEnd(startClimb(state, setup)));
    }
  });

  it('Joss on a steep floor: everyone arrives with full breath', () => {
    const setup = setupOf(13, ['ana', '', 'joss', 'cy', ''], 'ana');
    const roster = [born('ana', 'front', 3), born('joss', 'scout'), born('cy', 'medic', 3)];
    const asleep = startClimb(hall(clone(roster), 1, { highestFloor: ASLEEP }), setup);
    const state = hall(clone(roster), 1, { highestFloor: AWAKE });
    const woke = startClimb(state, setup);
    expect(asleep.heroes.every((h) => h.hp < h.maxHp)).toBe(true);
    expect(woke.heroes.every((h) => h.hp === h.maxHp)).toBe(true);
    expect(count(woke, lineFor('easy_climb', 'Joss'))).toBe(1);
    const end = toEnd(woke);
    expect(count(end, lineFor('easy_climb', 'Joss'))).toBe(1);
    namedOnce(state, end, 'joss', 'easy_climb', toEnd(startClimb(state, setup)));
    // On a floor that is not steep it does nothing and says nothing.
    expect(count(toEnd(startClimb(state, setupOf(12, ['ana', '', 'joss', 'cy', ''], 'ana'))), lineFor('easy_climb', 'Joss'))).toBe(0);
  });

  it('Wenna on a flooded floor: the water takes less of each heal while she stands', () => {
    const heal = (c: ClimbState) => {
      const l = c.log.find((x) => x.actor === 'cy' && x.kind === 'skill' && /mends/.test(x.text));
      return Number(/for (\d+)\./.exec(l!.text)![1]);
    };
    const hurt = (c: ClimbState) => {
      c.heroes[0].hp = 1;
      return c;
    };
    const setup = setupOf(11, ['ana', '', 'wenna', 'cy', ''], 'ana');
    const { asleep, woke, state } = both([born('ana', 'front', 3), born('wenna', 'caster', 5), born('cy', 'medic', 3)], 1, setup, hurt);
    expect(heal(woke)).toBeGreaterThan(heal(asleep));
    expect(count(woke, lineFor('clean_water', 'Wenna'))).toBe(1);
    namedOnce(state, woke, 'wenna', 'clean_water', toEnd(hurt(clone(startClimb(state, setup)))));
  });

  it('Fergus in front on a narrow floor: blows on him land softer, and not when he stands behind', () => {
    const firstHurt = (c: ClimbState, id: string) => {
      for (const l of c.log) {
        if (l.kind !== 'hurt' || l.actor !== id) continue;
        const m = /(?:for|takes) (\d+)\./.exec(l.text);
        if (m) return Number(m[1]);
      }
      return null;
    };
    const roster = [born('fergus', 'front', 4, { stats: { strength: 5, intelligence: 5, stamina: 30, agility: 5 } }), born('bo', 'back', 3), born('cy', 'medic', 3)];
    const setup = setupOf(16, ['fergus', '', 'bo', 'cy', ''], 'fergus');
    const { asleep, woke, state } = both(roster, 2, setup);
    expect(firstHurt(asleep, 'fergus')!).toBeGreaterThan(3);
    expect(firstHurt(woke, 'fergus')!).toBeLessThan(firstHurt(asleep, 'fergus')!);
    expect(count(woke, lineFor('narrow_guard', 'Fergus'))).toBe(1);
    namedOnce(state, woke, 'fergus', 'narrow_guard', toEnd(startClimb(state, setup)));
    // Behind the front row it gives nothing.
    const behind = startClimb(state, setupOf(16, ['bo', '', 'fergus', 'cy', ''], 'fergus'));
    expect(Object.keys(behind.scratch).filter((k) => /_m_takenCut/.test(k))).toEqual([]);
    expect(count(toEnd(behind), lineFor('narrow_guard', 'Fergus'))).toBe(0);
    // On a floor that is not narrow it gives nothing either.
    const wide = startClimb(state, setupOf(12, ['fergus', '', 'bo', 'cy', ''], 'fergus'));
    expect(Object.keys(wide.scratch).filter((k) => /_m_takenCut/.test(k))).toEqual([]);
  });

  it('Noemi standing at the end: each one who fell gets 5 more on each save', () => {
    const roster = [born('ana', 'front', 3), born('bo', 'back', 3), born('noemi', 'medic')];
    const base = saveChance({ medicStanding: true, bond: 0, tactic: 'steady' });
    let seed = 1;
    while (rollDeathCheck('ana', base, seedRng(seed))[0].survived || !rollDeathCheck('ana', base + 5, seedRng(seed))[0].survived) seed++;
    const fallen = (state: GameState, down: string[]) => {
      const c = clone(startClimb(state, setupOf(1, ['ana', '', 'bo', 'noemi', ''], 'bo')));
      for (const h of c.heroes) if (down.includes(h.id)) {
        h.hp = 0;
        h.downed = true;
      }
      c.round = 1;
      c.done = true;
      c.rng = seedRng(seed);
      return c;
    };
    const asleepState = hall(clone(roster), 1, { highestFloor: ASLEEP });
    expect(concludeClimb(asleepState, fallen(asleepState, ['ana'])).checks[0].survived).toBe(false);
    const state = hall(clone(roster), 1, { highestFloor: AWAKE });
    const out = concludeClimb(state, fallen(state, ['ana']));
    expect(out.checks[0]).toEqual(rollDeathCheck('ana', base + 5, seedRng(seed))[0]);
    expect(out.checks[0].survived).toBe(true);
    // With Noemi down as well, she adds nothing.
    const both = concludeClimb(state, fallen(state, ['ana', 'noemi']));
    expect(both.checks.find((k) => k.id === 'ana')).toEqual(rollDeathCheck('ana', saveChance({ medicStanding: false, bond: 0, tactic: 'steady' }), seedRng(seed))[0]);
    namedOnce(state, fallen(state, ['ana']), 'noemi', 'better_saves', fallen(state, ['ana']));
  });

  it('Pella at the break of a boss floor: the most hurt one standing gets a fifth of their health back', () => {
    const atBreak = (state: GameState) => {
      const c = clone(startClimb(state, setupOf(10, ['ana', '', 'pella', 'cy', ''], 'ana')));
      c.heroes[0].hp = Math.floor(c.heroes[0].maxHp / 3);
      let x = c;
      for (let guard = 0; x.pause !== 'break' && guard < 50; guard++) x = skipClimb(x);
      expect(x.pause).toBe('break');
      return x;
    };
    const roster = [born('ana', 'front', 3), born('pella', 'caster'), born('cy', 'medic', 3)];
    const plain = atBreak(hall(clone(roster), 1, { highestFloor: ASLEEP }));
    const state = hall(clone(roster), 1, { highestFloor: AWAKE });
    const healed = atBreak(state);
    const a = plain.heroes[0];
    expect(healed.heroes[0].hp).toBe(Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.2)));
    expect(count(healed, lineFor('break_mend', 'Pella'))).toBe(1);
    const end = toEnd(healed);
    expect(count(end, lineFor('break_mend', 'Pella'))).toBe(1);
    namedOnce(state, end, 'pella', 'break_mend', toEnd(atBreak(state)));
  });

  it('Mave makes each stage 1 round longer, and the told count says so', () => {
    const setup = setupOf(6, ['ana', '', 'mave', 'cy', ''], 'ana');
    const c = startClimb(hall([born('ana', 'front', 3), born('mave', 'back'), born('cy', 'medic', 3)], 1, { highestFloor: AWAKE }), setup);
    expect(c.scratch.limit).toBe(floorByNumber(6)!.maxRounds + 1);
    expect(count(c, lineFor('long_breath', 'Mave'))).toBe(1);
  });

  it('Tobin softens a keeper\'s heavy blow for everyone, as a party number', () => {
    const c = startClimb(hall([born('tobin', 'front'), born('bo', 'back', 3)], 1, { highestFloor: AWAKE }), setupOf(10, ['tobin', '', 'bo', '', ''], 'tobin'));
    expect(c.scratch.p_chargeEase).toBe(20);
    expect(c.scratch.p_chargeEase_by).toBe(1);
  });

  it('Vida: blows on her land a tenth softer, and the log says so once', () => {
    const firstHurt = (c: ClimbState, id: string) => {
      for (const l of c.log) {
        if (l.kind !== 'hurt' || l.actor !== id) continue;
        const m = /(?:for|takes) (\d+)\./.exec(l.text);
        if (m) return Number(m[1]);
      }
      return null;
    };
    expect(own('vida').hero).toEqual({ takenCut: 10 });
    const roster = [born('vida', 'front', 4, { stats: { strength: 5, intelligence: 5, stamina: 30, agility: 5 } }), born('bo', 'back', 3), born('cy', 'medic', 3)];
    const setup = setupOf(16, ['vida', '', 'bo', 'cy', ''], 'vida');
    const { asleep, woke, state } = both(roster, 2, setup);
    expect(firstHurt(asleep, 'vida')!).toBeGreaterThan(9);
    expect(firstHurt(woke, 'vida')!).toBeLessThan(firstHurt(asleep, 'vida')!);
    expect(count(woke, lineFor('first_move', 'Vida'))).toBe(1);
    namedOnce(state, woke, 'vida', 'first_move', toEnd(startClimb(state, setup)));
  });

  it('Ambrose brings the number that lifts Low Mood for the whole party', () => {
    const c = startClimb(hall([born('ambrose', 'front'), born('bo', 'back', 3)], 1, { highestFloor: AWAKE }), setupOf(1, ['ambrose', '', 'bo', '', ''], 'ambrose'));
    expect(c.scratch.p_noLow).toBe(1);
  });
});

// ----- outside the fight ----------------------------------------------------

describe('outside the fight', () => {
  const kit = { ...makeHero('kit', 'back', 3), star: 4, hallmarks: ['sure_gear'] };
  const everard = makeHero('everard', 'caster', 4);

  it('runEase gives 3 for a living holder of the run hallmark in the party, once awake', () => {
    const g = hall([kit, makeHero('ana', 'front', 3), everard], 1, { highestFloor: 6 });
    expect(runEase(g, ['kit', 'ana'])).toBe(3);
    expect(runEase(g, ['ana', 'everard'])).toBe(0);
    expect(runEase(g, ['ghost', 'ana'])).toBe(0);
    expect(runEase({ ...g, highestFloor: 5 }, ['kit', 'ana'])).toBe(0);
    // Gone from the roster, he eases nothing.
    expect(runEase({ ...g, roster: g.roster.filter((h) => h.id !== 'kit') }, ['kit'])).toBe(0);
  });

  it('noStrain holds for the holder of the track hallmark, once awake', () => {
    const g = hall([everard, kit], 1, { highestFloor: 6 });
    expect(noStrain(g, everard)).toBe(true);
    expect(noStrain(g, kit)).toBe(false);
    expect(noStrain({ ...g, highestFloor: 5 }, everard)).toBe(false);
    expect(noStrain(g, makeHero('everard', 'caster', 3))).toBe(false);
  });

  it('a born one that acts outside the fight is known from the moment hallmarks wake', () => {
    const g = hall([everard], 1, { highestFloor: 5 });
    expect(isShown(g, everard, 'no_strain')).toBe(false);
    expect(isShown({ ...g, highestFloor: 6 }, everard, 'no_strain')).toBe(true);
    const fergus = makeHero('fergus', 'front', 4);
    expect(isShown({ ...g, highestFloor: 6 }, fergus, 'narrow_guard')).toBe(false);
    expect(isShown({ ...g, highestFloor: 6, flags: [shownFlag('fergus', 'narrow_guard')] }, fergus, 'narrow_guard')).toBe(true);
  });
});

// ----- offers and picks -------------------------------------------------------

describe('offers', () => {
  const g = (salt: number, roster: HeroState[] = []) => ({ ...hall(roster, 1, { highestFloor: 6 }), salt });

  it('the same save offers the same two, and a different salt can offer others', () => {
    const fergus = { ...makeHero('fergus', 'front', 4), star: 5 };
    const a = drawOffer(g(11), fergus, 5);
    expect(a).toHaveLength(OFFER_SIZE);
    expect(a[0]).not.toBe(a[1]);
    expect(drawOffer(g(11), fergus, 5)).toEqual(a);
    expect(drawOffer(loadGame(saveGame(g(11)))!, fergus, 5)).toEqual(a);
    // Nothing that moves in play changes it: not the dice, the day or the floors.
    expect(drawOffer({ ...g(11), rng: seedRng(999), day: 40, highestFloor: 15 }, fergus, 5)).toEqual(a);
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) seen.add(drawOffer(g(s), fergus, 5).join());
    expect(seen.size).toBeGreaterThan(3);
  });

  it('a hero born at three who does not hold their own is always offered it, with one other', () => {
    for (const h of WRITTEN.filter((x) => x.star === 3)) {
      for (let s = 0; s < 20; s++) {
        const hero = { ...makeHero(h.id, h.role, 3), star: 4 };
        const offer = drawOffer(g(s), hero, 4);
        expect(offer, h.id).toHaveLength(2);
        expect(offer[0]).toBe(own(h.id).id);
        expect(def(offer[1]).own).toBeUndefined();
      }
    }
  });

  it('nobody is offered another hero\'s own, or one they hold, or one not for their role', () => {
    for (const h of WRITTEN) {
      for (const birth of [3, 4, 5]) {
        for (let s = 0; s < 30; s++) {
          const hero = { ...makeHero(h.id, h.role, birth), star: birth === 3 ? 5 : birth + 1, hallmarks: birth === 3 ? [own(h.id).id] : ['thick_skin'] };
          const offer = drawOffer(g(s), hero, hero.star);
          expect(offer, h.id).toHaveLength(2);
          for (const id of offer) {
            expect(def(id).own, `${h.id} ${id}`).toBeUndefined();
            expect(heldBy(hero)).not.toContain(id);
            if (def(id).roles) expect(def(id).roles).toContain(hero.role);
          }
        }
      }
    }
  });

  it('a spare hand is offered two of those anyone can have', () => {
    const spare = { ...makeHero('spare-0003', 'medic', 3), named: false, star: 4 };
    const offer = drawOffer(g(5), spare, 4);
    expect(offer).toHaveLength(2);
    for (const id of offer) expect(def(id).own).toBeUndefined();
  });

  it('offers nothing when fewer than two fit', () => {
    const anyone = HALLMARKS.filter((d) => !d.own && !d.roles).map((d) => d.id);
    const front = { ...makeHero('fergus', 'front', 4), star: 7, hallmarks: anyone.slice(1) };
    expect(drawOffer(g(1), front, 7)).toEqual([]);
    const all = { ...front, hallmarks: anyone };
    expect(drawOffer(g(1), all, 7)).toEqual([]);
    // Born at three, with their own still to come but nothing else left: no offer either.
    const kit = { ...makeHero('kit', 'back', 3), star: 7, hallmarks: anyone };
    expect(drawOffer(g(1), kit, 7)).toEqual([]);
  });
});

describe('picks', () => {
  const hesper = { ...makeHero('hesper', 'medic', 3), star: 4, hallmarkOffer: ['dark_sense', 'kind_hands'] };
  const g = hall([hesper, makeHero('ana', 'front', 3)], 1, { highestFloor: 6 });

  it('takes only a hallmark from the open offer', () => {
    expect(hallmarkAct(g, { type: 'pickHallmark', id: 'hesper', hallmark: 'heavy_hand' })).toBe(g);
    expect(step(g, { type: 'pickHallmark', id: 'hesper', hallmark: 'nothing' })).toBe(g);
    expect(step(g, { type: 'pickHallmark', id: 'ana', hallmark: 'dark_sense' })).toBe(g);
    expect(step(g, { type: 'pickHallmark', id: 'ghost', hallmark: 'dark_sense' })).toBe(g);
  });

  it('puts the pick in a slot, closes the offer and marks it known at once', () => {
    const s = step(g, { type: 'pickHallmark', id: 'hesper', hallmark: 'kind_hands' });
    const h = s.roster[0];
    expect(h.hallmarks).toEqual(['kind_hands']);
    expect(h.hallmarkOffer).toBeNull();
    expect(s.flags).toContain(shownFlag('hesper', 'kind_hands'));
    expect(isShown(s, h, 'kind_hands')).toBe(true);
    // A second press does nothing: the offer is closed.
    expect(step(s, { type: 'pickHallmark', id: 'hesper', hallmark: 'dark_sense' })).toBe(s);
    expect(loadGame(saveGame(s))).toEqual(s);
  });

  it('a picked one never comes up on a result card, because it is known already', () => {
    const s = step(g, { type: 'pickHallmark', id: 'hesper', hallmark: 'dark_sense' });
    const party = [s.roster[0], born('bo', 'front', 3), born('cy', 'medic', 3)];
    const state = { ...s, roster: [{ ...party[0], stats: { ...GIANT }, climber: true }, party[1], party[2]], highestFloor: AWAKE };
    const c = toEnd(startClimb(state, setupOf(7, ['bo', '', 'hesper', 'cy', ''], 'bo')));
    expect(count(c, lineFor('dark_sense', 'Hesper'))).toBe(1);
    expect(conclude(state, c).lastResult!.outcome.marks).toBeUndefined();
  });

  it('holds the slot count: no pick into a full star', () => {
    const fergus = { ...makeHero('fergus', 'front', 4), hallmarkOffer: ['heavy_hand', 'thick_skin'] };
    const full = hall([fergus], 1, { highestFloor: 6 });
    expect(step(full, { type: 'pickHallmark', id: 'fergus', hallmark: 'heavy_hand' })).toBe(full);
    const room = hall([{ ...fergus, star: 5 }], 1, { highestFloor: 6 });
    const s = step(room, { type: 'pickHallmark', id: 'fergus', hallmark: 'heavy_hand' });
    expect(heldBy(s.roster[0])).toEqual(['narrow_guard', 'heavy_hand']);
    expect(heldBy(s.roster[0]).length).toBe(slotsOf(s.roster[0]));
  });

  it('slots are one for a hallmark of their own from birth, and one for each tempering', () => {
    const at = (id: string, birth: number, stars: number[], extra: Partial<HeroState> = {}) =>
      stars.map((star) => slotsOf({ ...makeHero(id, 'front', birth, extra), star }));
    expect(at('tobin', 3, [3, 4, 5, 6])).toEqual([0, 1, 2, 3]);
    expect(at('fergus', 4, [4, 5, 6])).toEqual([1, 2, 3]);
    expect(at('wenna', 5, [5, 6])).toEqual([1, 2]);
    // A hero with no hallmark of their own, and a spare hand, have only what tempering adds.
    expect(at('newcomer', 4, [4, 5, 6])).toEqual([0, 1, 2]);
    expect(at('spare-0001', 4, [4], { named: false })).toEqual([0]);
  });
});

// ----- the result card's flags, and the repair ---------------------------------

describe('afterClimbMarks', () => {
  it('sets one flag for each hallmark the card names, never twice', () => {
    const g = hall([makeHero('fergus', 'front', 4)], 1, { highestFloor: 6, flags: ['x'] });
    const outcome = { marks: [{ heroId: 'fergus', id: 'narrow_guard' }, { heroId: 'fergus', id: 'narrow_guard' }] } as unknown as ClimbOutcome;
    const s = afterClimbMarks(g, outcome);
    expect(s.flags).toEqual(['x', 'mark.fergus.narrow_guard']);
    expect(afterClimbMarks(s, outcome)).toBe(s);
    expect(afterClimbMarks(g, {} as ClimbOutcome)).toBe(g);
    expect(shownFlag('a', 'b')).toBe(markFlag('a', 'b'));
  });
});

describe('the repair', () => {
  it('leaves a sound hero as it is', () => {
    const h = { ...makeHero('hesper', 'medic', 3), star: 5, hallmarks: ['dark_sense', 'kind_hands'], hallmarkOffer: null };
    expect(repairHallmarks(h)).toBe(h);
    const o = { ...makeHero('fergus', 'front', 4), star: 5, hallmarkOffer: ['heavy_hand', 'braced'] };
    expect(repairHallmarks(o)).toBe(o);
  });

  it('drops unknown ids and repeats, a bad offer, and picks beyond the slots of the star', () => {
    const broken = { ...makeHero('hesper', 'medic', 3), star: 4, hallmarks: ['nothing', 'kind_hands', 'kind_hands', 'braced'], hallmarkOffer: ['braced'] };
    const fixed = repairHallmarks(broken);
    expect(fixed.hallmarks).toEqual(['kind_hands']);
    expect(fixed.hallmarkOffer).toBeNull();
    expect(repairHallmarks(fixed)).toBe(fixed);
    // The own one from birth takes a slot and is never also kept as a pick.
    const fergus = { ...makeHero('fergus', 'front', 4), hallmarks: ['narrow_guard', 'heavy_hand'], hallmarkOffer: ['heavy_hand', 'heavy_hand'] };
    expect(repairHallmarks(fergus)).toMatchObject({ hallmarks: [], hallmarkOffer: null });
    expect(repairHallmarks({ ...fergus, star: 6 }).hallmarks).toEqual(['heavy_hand']);
    for (const offer of [['heavy_hand', 'nothing'], ['a', 'b', 'c'], [], 'heavy_hand', 7]) {
      expect(repairHallmarks({ ...fergus, star: 6, hallmarkOffer: offer as never }).hallmarkOffer).toBeNull();
    }
    expect(repairHallmarks({ ...fergus, hallmarks: 'braced' as never }).hallmarks).toEqual([]);
  });

  it('runs on load, and a second load gives the same game', () => {
    const broken = { ...makeHero('hesper', 'medic', 3), star: 4, hallmarks: ['nothing', 'kind_hands', 'braced'], hallmarkOffer: ['braced', 'braced'] };
    const g = hall([broken], 1, { highestFloor: 6 });
    const once = loadGame(saveGame(g))!;
    expect(once.roster[0].hallmarks).toEqual(['kind_hands']);
    expect(once.roster[0].hallmarkOffer).toBeNull();
    expect(loadGame(saveGame(once))).toEqual(once);
  });

  it('drops a sound offer of two when every slot is filled, so the tempering card can close', () => {
    // Hesper, tempered once, already holds a pick in her one slot, yet a backup still keeps an offer and an open card.
    const full = { ...makeHero('hesper', 'medic', 3), star: 4, hallmarks: ['kind_hands'], hallmarkOffer: ['braced', 'heavy_hand'] };
    const card = { id: 'hesper', from: 3, to: 4, rose: 1, offer: ['braced', 'heavy_hand'], first: true, wardenAside: false };
    const g = hall([full, makeHero('tobin', 'front', 3)], 1, { highestFloor: 6, temperCard: card });
    // As it stands the card can never close: a pick is refused for want of a slot, and the card waits for the pick.
    expect(step(g, { type: 'pickHallmark', id: 'hesper', hallmark: 'braced' })).toBe(g);
    expect(step(g, { type: 'clearTemperCard' })).toBe(g);
    const once = loadGame(saveGame(g))!;
    const hesper = once.roster.find((h) => h.id === 'hesper')!;
    expect(hesper.hallmarkOffer).toBeNull();
    expect(hesper.hallmarks).toEqual(['kind_hands']);
    expect(once.temperCard).toEqual(card);
    expect(step(once, { type: 'clearTemperCard' }).temperCard).toBeNull();
    expect(loadGame(saveGame(once))).toEqual(once);
    // An offer for a slot that is still free is kept.
    const room = { ...full, star: 5 };
    expect(loadGame(saveGame({ ...g, roster: [room, g.roster[1]] }))!.roster[0].hallmarkOffer).toEqual(['braced', 'heavy_hand']);
  });
});
