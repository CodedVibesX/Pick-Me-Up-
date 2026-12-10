// The floor system: chapters, floor rules, tells, the keeper's charge, two stages, pauses, escape,
// what comes home, the bonus, the second clear, the level line and the saves.
// Each test builds its situation by hand, so none of it depends on how a floor is tuned.
// Test floors are numbered 900 and up and taken out again after each test.

import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  REPEAT_GRIT_SHARE, REPEAT_GROWS_BONDS, REPEAT_XP_ABOVE_LINE, TOLD_LIMIT, applyClimb, canPause, chargeAnswered, concludeClimb, limitLine, limitWarn, rollDeathCheck, skipClimb,
  OLD_ROUND_LIMIT, roundLimit, stageLimit, stageRound, startClimb, stepClimb,
} from '../src/engine/combat';
import { CHAPTERS, ENEMIES, FLOORS, MISSION_TYPES, RULE_LINES, floorByNumber, type EnemyDef, type FloorDef } from '../src/engine/floors';
import { climbRefusal, loadGame, saveGame, step } from '../src/engine/game';
import { levelAfter, maxHpOf } from '../src/engine/leveling';
import { seedRng } from '../src/engine/rng';
import type { ClimbState, GameState, HeroState, Role } from '../src/engine/types';
import { readSave } from '../src/ports/saves';
import { withoutNewFields } from './growthFields';
import { hall, makeHero, play, setupOf, wall as wallAtOne } from './helpers';

// A named hero is three star or more since the cast lost its one and two stars, and a save that holds a lower one
// is changed as it loads. The walls of these tests are three star, so a save of them reads back as it was.
const wall = (id: string, role: Role = 'front'): HeroState => ({ ...wallAtOne(id, role), star: 3, birthStar: 3 });

// ----- test Press and test floors --------------------------------------------------

const KEEPER_WARN = 'The test keeper gathers itself.';
const KEEPER_LANDS = 'The test keeper comes down on everyone.';
const KEEPER_BROKEN = 'Struck all together, the test keeper only swipes at one.';
const TIDE_TELL = 'The test water gathers.';

const TEST_ENEMIES: Record<string, EnemyDef> = {
  tdummy: {
    kind: 'tdummy', singular: 'Dummy', plural: 'Dummies', vague: 'a test shape',
    hp: 100000, attack: 1, power: 1, defence: 0, agility: 1, reach: 'front', killable: true, everyRounds: 1, holds: false, verb: 'taps',
  },
  tweak: {
    kind: 'tweak', singular: 'Weakling', plural: 'Weaklings', vague: 'a small shape',
    hp: 1, attack: 1, power: 1, defence: 0, agility: 1, reach: 'front', killable: true, everyRounds: 1, holds: false, verb: 'brushes',
  },
  ttide: {
    kind: 'ttide', singular: 'Test tide', plural: 'Test tide', vague: 'the water',
    hp: 999, attack: 1, power: 1, defence: 99, agility: 1, reach: 'back', killable: false, everyRounds: 2, holds: false, verb: 'washes over',
    tell: TIDE_TELL,
  },
  tkeeper: {
    kind: 'tkeeper', singular: 'Keeper', plural: 'Keepers', vague: 'something huge',
    hp: 100000, attack: 40, power: 1, defence: 0, agility: 1, reach: 'back', killable: true, everyRounds: 1, holds: false, verb: 'swipes at',
    charge: { every: 3, power: 2, warn: KEEPER_WARN, lands: KEEPER_LANDS, broken: KEEPER_BROKEN },
  },
};

function testFloor(number: number, extra: Partial<FloorDef> = {}): FloorDef {
  return {
    number, name: 'The Test Course', chapter: 9, beat: 'plain', levelLine: 3,
    mission: 'subjugate', sentence: 'Clear the test course.', roundsTarget: null,
    enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 30,
    rewards: { grit: 100, keystones: 5, xp: 50 },
    hidden: { flag: `floor${number}.hidden.testMark`, condition: 'noneDowned', test: 'Nobody downed.', seen: 'A test mark is seen.' },
    ...extra,
  };
}

/** A floor that holds for two rounds against the test tide, then a second task. */
function twoStage(number: number, second: FloorDef['second'], extra: Partial<FloorDef> = {}): FloorDef {
  return testFloor(number, {
    mission: 'survive', sentence: 'Hold the test course.', roundsTarget: 2,
    enemies: [{ kind: 'ttide', count: 1 }, { kind: 'tdummy', count: 1 }],
    second, beat: 'gate', ...extra,
  });
}

function add(...floors: FloorDef[]): void {
  FLOORS.push(...floors);
}

beforeEach(() => {
  Object.assign(ENEMIES, TEST_ENEMIES);
});

afterEach(() => {
  for (let i = FLOORS.length - 1; i >= 0; i--) if (FLOORS[i].number >= 900) FLOORS.splice(i, 1);
  for (const k of Object.keys(TEST_ENEMIES)) delete ENEMIES[k];
});

// ----- helpers ---------------------------------------------------------------------

const walls = () => [wall('ana'), wall('bo', 'back'), wall('cy', 'back')];
const wallSlots = ['ana', '', 'bo', 'cy', ''];

function begin(floor: number, roster: HeroState[] = walls(), slots: string[] = wallSlots, seed = 1, extra: Partial<GameState> = {}): ClimbState {
  return startClimb(hall(roster, seed, { highestFloor: floor - 1, ...extra }), setupOf(floor, slots, roster[0].id));
}

function steps(c: ClimbState, n: number): ClimbState {
  let x = c;
  for (let i = 0; i < n; i++) x = stepClimb(x);
  return x;
}

const roundLines = (c: ClimbState, round: number) => c.log.filter((l) => l.round === round);
const texts = (c: ClimbState) => c.log.map((l) => l.text);

/** True for a line written by an enemy's own action: a blow that hurt someone, or a miss or a stagger. */
const enemyAction = (l: ClimbState['log'][number]) => (l.kind === 'hurt' && !!l.target && l.target.includes('_')) || (l.kind === 'scene' && !!l.actor && l.actor.includes('_'));
const heroAction = (l: ClimbState['log'][number]) => l.kind === 'strike' || l.kind === 'skill';

// ----- rule 1: chapters and beats --------------------------------------------------

describe('rule 1: chapters and beats', () => {
  it('puts every floor in its chapter and beat, and names the chapters from the outline', () => {
    // Kill line: the chapter and beat of any floor in FLOORS, or a name in CHAPTERS, in src/engine/floors.ts.
    const beats: Record<number, [number, string]> = {
      1: [1, 'opening'], 2: [1, 'plain'], 3: [1, 'gate'],
      4: [2, 'opening'], 5: [2, 'plain'], 6: [2, 'gate'],
      7: [3, 'opening'], 8: [3, 'plain'], 9: [3, 'landing'], 10: [3, 'gate'],
      11: [4, 'opening'], 12: [4, 'plain'], 13: [4, 'plain'], 14: [4, 'landing'], 15: [4, 'gate'],
      16: [5, 'opening'], 17: [5, 'plain'], 18: [5, 'plain'], 19: [5, 'landing'], 20: [5, 'gate'],
    };
    expect(FLOORS.map((f) => f.number)).toEqual(Object.keys(beats).map(Number));
    for (const f of FLOORS) expect([f.chapter, f.beat], `floor ${f.number}`).toEqual(beats[f.number]);
    expect(CHAPTERS).toEqual([
      { number: 1, name: 'The Call', first: 1, last: 3 },
      { number: 2, name: 'Weight', first: 4, last: 6 },
      { number: 3, name: 'The First Ten', first: 7, last: 10 },
      { number: 4, name: 'Trainee Row', first: 11, last: 15 },
      { number: 5, name: 'Equipment', first: 16, last: 20 },
    ]);
    // The chapter names are word for word those of the chapter outline in the story bible.
    const bible = readFileSync('docs/story-bible.md', 'utf8');
    for (const ch of CHAPTERS) expect(bible).toContain(`${ch.number}. **${ch.name}.** Floors ${ch.first} to ${ch.last}.`);
  });

  it('keeps floors 1 to 6 as they were, and floors 3 and 6 are gates with one stage and no keeper', () => {
    // Kill line: a mission, enemy kind, task length, reward or hidden goal of floors 1 to 6 in src/engine/floors.ts.
    // Names and sentences are the owner's to change, so no test pins them. The counts of enemies, the strength of
    // the brace post or the surveyor and the round limit are balance numbers: tests/balance.test.ts holds them to the bands.
    const old = FLOORS.slice(0, 6).map((f) => [f.mission, f.roundsTarget, f.enemies.map((g) => g.kind), f.rewards, f.hidden.flag, f.hidden.condition, f.wardHp !== undefined]);
    expect(old).toEqual([
      ['subjugate', null, ['drips', 'sounders'], { grit: 400, keystones: 10, xp: 80 }, 'floor1.hidden.quarryMark', 'noneDowned', false],
      ['explore', 9, ['drips', 'slackwater'], { grit: 600, keystones: 10, xp: 120 }, 'floor2.hidden.surveyStake', 'twoStanding', false],
      ['defend', 8, ['drips', 'sounders'], { grit: 800, keystones: 15, xp: 170 }, 'floor3.hidden.carvedNames', 'postAboveHalf', true],
      ['escort', 6, ['drips', 'keelCrabs'], { grit: 1000, keystones: 15, xp: 230 }, 'floor4.hidden.surveySlate', 'escortUnhurt', true],
      ['survive', 8, ['undertow', 'weighmen'], { grit: 1400, keystones: 20, xp: 300 }, 'floor5.hidden.heardItSettle', 'noneDowned', false],
      ['seize', 5, ['keelCrabs', 'sounders', 'weighmen', 'tolling'], { grit: 1800, keystones: 25, xp: 380 }, 'floor6.hidden.quarryTally', 'coverUsed', false],
    ]);
    for (const f of FLOORS.slice(0, 6)) {
      expect(f.rule).toBeUndefined();
      expect(f.second).toBeUndefined();
      expect(f.cleanPay).toBeUndefined();
      expect(f.enemies.some((g) => ENEMIES[g.kind].charge)).toBe(false);
      expect(canPause(f)).toBe(false);
    }
  });

  it('gives floors 10, 15 and 20 a second stage with a keeper, and no other floor either', () => {
    // Kill line: a second stage or a keeper on the wrong floor in src/engine/floors.ts.
    for (const f of FLOORS) {
      const boss = [10, 15, 20].includes(f.number);
      expect(!!f.second, `floor ${f.number}`).toBe(boss);
      expect(f.enemies.some((g) => ENEMIES[g.kind].charge), `floor ${f.number} first stage`).toBe(false);
      if (f.second) expect(f.second.enemies.filter((g) => ENEMIES[g.kind].charge).length).toBe(1);
      expect(canPause(f)).toBe(boss);
    }
  });

  it('every floor from 7 up has a bonus of 15 and a hidden flag of the form floorN.hidden.word', () => {
    // Kill line: cleanPay or a hidden flag of any floor from 7 up in src/engine/floors.ts.
    for (const f of FLOORS.filter((x) => x.number >= 7)) {
      expect(f.cleanPay, `floor ${f.number}`).toBe(15);
      expect(f.hidden.flag).toMatch(new RegExp(`^floor${f.number}\\.hidden\\.[a-z][A-Za-z]*$`));
    }
    // Every mission type is used from floor 7 up, escape included, and every kind exists and has no underscore.
    expect(new Set(FLOORS.filter((x) => x.number >= 7).flatMap((f) => [f.mission, ...(f.second ? [f.second.mission] : [])]))).toEqual(new Set(MISSION_TYPES));
    for (const f of FLOORS) {
      for (const g of [...f.enemies, ...(f.second?.enemies ?? [])]) {
        expect(ENEMIES[g.kind], g.kind).toBeDefined();
        expect(g.kind).not.toContain('_');
      }
      if (f.shows !== undefined) {
        expect(f.beat).toBe('landing');
        expect(floorByNumber(f.shows)).toBeDefined();
      }
    }
    for (const def of Object.values(ENEMIES)) if (def.charge) expect(def.charge.every).toBeGreaterThanOrEqual(3);
  });

  it('puts dark only where something acts every round, and narrow only where at most half the attack reaches the front', () => {
    // Kill line: a dark or narrow floor in src/engine/floors.ts whose enemies break the rule.
    for (const f of FLOORS) {
      const stages = [f, ...(f.second ? [f.second] : [])];
      if (f.rule === 'dark') for (const st of stages) expect(st.enemies.some((g) => ENEMIES[g.kind].everyRounds === 1), `floor ${f.number}`).toBe(true);
      if (f.rule === 'narrow') {
        for (const st of stages) {
          const attack = (front: boolean) => st.enemies
            .filter((g) => (ENEMIES[g.kind].reach === 'front') === front)
            .reduce((sum, g) => sum + g.count * ENEMIES[g.kind].attack * ENEMIES[g.kind].power / ENEMIES[g.kind].everyRounds, 0);
          expect(attack(true), `floor ${f.number}`).toBeLessThanOrEqual(attack(false));
        }
      }
    }
  });

  it('has no dash between words in any text a player reads on the floors', () => {
    // Kill line: any line of floor or enemy text in src/engine/floors.ts.
    const lines: string[] = [];
    for (const f of FLOORS) {
      lines.push(f.name, f.sentence, f.hidden.seen, ...(f.second ? [f.second.sentence] : []));
    }
    for (const d of Object.values(ENEMIES)) {
      lines.push(d.singular, d.plural, d.vague, d.verb, ...(d.tell ? [d.tell] : []), ...(d.charge ? [d.charge.warn, d.charge.lands, d.charge.broken] : []));
    }
    for (const r of Object.values(RULE_LINES)) lines.push(r.first, r.answer, ...(r.firstWithScout ? [r.firstWithScout] : []));
    for (const c of CHAPTERS) lines.push(c.name);
    for (const line of lines) expect(line, line).not.toMatch(/\w-\w|\u2014|\u2013/);
  });
});

// ----- rule 2: one rule on some floors ------------------------------------------------

describe('rule 2: floor rules', () => {
  it('dark: in the first stage round the Press acts before the party, unless a scout stands in it', () => {
    // Kill line: the dark key of 2000 in playRound in src/engine/combat.ts.
    add(testFloor(901, { rule: 'dark', enemies: [{ kind: 'tdummy', count: 3 }] }));
    const c = steps(begin(901), 2);
    const r1 = roundLines(c, 1);
    const firstHero = r1.findIndex(heroAction);
    const lastEnemy = r1.map(enemyAction).lastIndexOf(true);
    expect(firstHero).toBeGreaterThan(lastEnemy);
    expect(lastEnemy).toBeGreaterThanOrEqual(0);
    // In the next round the quick go first again.
    const r2 = roundLines(c, 2);
    expect(r2.findIndex(heroAction)).toBeLessThan(r2.findIndex(enemyAction));
    expect(texts(c)).toContain(RULE_LINES.dark.first);

    // With a scout standing nothing changes: the scout is first, and the rest go by speed.
    const roster = [wall('ana'), wall('bo', 'back'), wall('sky', 'scout')];
    const s = steps(begin(901, roster, ['ana', '', 'bo', 'sky', '']), 1);
    const s1 = roundLines(s, 1);
    expect(s1.find((l) => heroAction(l) || enemyAction(l))!.actor).toBe('sky');
    expect(s1.findIndex(heroAction)).toBeLessThan(s1.findIndex(enemyAction));
    expect(texts(s)).toContain(RULE_LINES.dark.firstWithScout);
    expect(texts(s)).not.toContain(RULE_LINES.dark.first);
  });

  it('dark: the first round of a second stage is dark too, and a scout acts first in it', () => {
    // Kill line: the stage round, not the round, in the dark and scout lines of playRound in src/engine/combat.ts.
    add(twoStage(902, { mission: 'subjugate', sentence: 'Clear the rest.', roundsTarget: null, enemies: [{ kind: 'tdummy', count: 3 }], maxRounds: 30 }, { rule: 'dark' }));
    const atBreak = steps(begin(902), 2);
    expect(atBreak.pause).toBe('break');
    const c = stepClimb(atBreak);
    const first = roundLines(c, 3);
    expect(first.findIndex(heroAction)).toBeGreaterThan(first.map(enemyAction).lastIndexOf(true));

    const roster = [wall('ana'), wall('bo', 'back'), wall('sky', 'scout')];
    const s = stepClimb(steps(begin(902, roster, ['ana', '', 'bo', 'sky', '']), 2));
    expect(roundLines(s, 3).find((l) => heroAction(l) || enemyAction(l))!.actor).toBe('sky');
  });

  it('steep: everyone starts at 85 percent of full health, rounded down, never under 1', () => {
    // Kill line: the steep start in startClimb in src/engine/combat.ts.
    add(testFloor(903, { rule: 'steep' }), testFloor(904));
    const roster = [makeHero('ana', 'front', 3), makeHero('bo', 'back', 3), makeHero('cy', 'medic', 3)];
    const steep = begin(903, roster);
    const flat = begin(904, roster);
    for (const [i, h] of steep.heroes.entries()) {
      expect(h.maxHp).toBe(maxHpOf(roster[i]));
      expect(h.hp).toBe(Math.max(1, Math.floor(h.maxHp * 0.85)));
      expect(flat.heroes[i].hp).toBe(flat.heroes[i].maxHp);
    }
    expect(texts(steps(steep, 1))).toContain(RULE_LINES.steep.first);
  });

  it('flooded: every heal gives back 30 percent less, rounded down', () => {
    // Kill line: the flooded cut in healAlly in src/engine/combat.ts.
    add(testFloor(905, { rule: 'flooded' }), testFloor(906));
    const roster = [makeHero('ana', 'front', 3), makeHero('bo', 'back', 3), makeHero('cy', 'medic', 3)];
    const mend = Math.round(roster[2].stats.intelligence * 1.4);
    const healed = (floor: number): number[] => {
      let c = begin(floor, roster);
      c.heroes[0].hp = 5;
      c = steps(c, 4);
      return c.log.filter((l) => l.kind === 'skill' && l.actor === 'cy').map((l) => Number(/for (\d+)\./.exec(l.text)![1]));
    };
    const wet = healed(905);
    const dry = healed(906);
    expect(wet.length).toBeGreaterThan(0);
    expect(dry.length).toBeGreaterThan(0);
    expect(wet[0]).toBe(Math.max(1, Math.floor(mend * 0.7)));
    expect(dry[0]).toBe(mend);
  });

  it('flooded: every line that reports a heal says the water took part of it', () => {
    // Kill line: the wet clause in healAlly in src/engine/combat.ts.
    add(testFloor(911, { rule: 'flooded' }), testFloor(912));
    const roster = [makeHero('ana', 'front', 3), makeHero('bo', 'back', 3), makeHero('cy', 'medic', 3)];
    const heals = (floor: number) => {
      const c = begin(floor, roster);
      c.heroes[0].hp = 5;
      return steps(c, 4).log.filter((l) => l.kind === 'skill' && l.actor === 'cy');
    };
    const wet = heals(911);
    expect(wet.length).toBeGreaterThan(0);
    for (const l of wet) expect(l.text.endsWith(' The water takes part of it.')).toBe(true);
    for (const l of heals(912)) expect(l.text).not.toContain('water');
  });

  it('narrow: refuses two in front with the plain line, and lets one in', () => {
    // Kill line: the narrow refusal in startClimb in src/engine/combat.ts.
    add(testFloor(907, { rule: 'narrow' }));
    const roster = [wall('ana'), wall('bo'), wall('cy', 'back')];
    const s = hall(roster, 1, { highestFloor: 906 });
    expect(climbRefusal(s, setupOf(907, ['ana', 'bo', 'cy'], 'ana'))).toBe('Floor 907 is narrow. Only one can stand in front.');
    expect(() => startClimb(s, setupOf(907, ['ana', 'bo', 'cy'], 'ana'))).toThrow('Floor 907 is narrow. Only one can stand in front.');
    expect(climbRefusal(s, setupOf(907, ['ana', '', 'bo', 'cy'], 'ana'))).toBeNull();
    expect(climbRefusal(s, setupOf(907, ['', 'bo', 'cy'], 'bo'))).toBeNull();
  });

  it('narrow: a Press with front reach sends 60 percent of its blows to the front, not 85', () => {
    // Kill line: the 0.6 for a narrow floor in enemyAct in src/engine/combat.ts.
    add(testFloor(908, { rule: 'narrow', enemies: [{ kind: 'tdummy', count: 3 }] }), testFloor(909, { enemies: [{ kind: 'tdummy', count: 3 }] }));
    const share = (floor: number): number => {
      let front = 0;
      let all = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const c = steps(begin(floor, walls(), wallSlots, seed), 20);
        for (const l of c.log) {
          const target = l.kind === 'hurt' && l.target?.startsWith('tdummy') ? l.actor : l.kind === 'scene' && l.actor?.startsWith('tdummy') && l.text.includes('misses') ? l.target : undefined;
          if (!target) continue;
          all += 1;
          if (target === 'ana') front += 1;
        }
      }
      return front / all;
    };
    const narrow = share(908);
    const open = share(909);
    // One front and two behind: 0.6 + 0.4 / 3 is about 0.73, and 0.85 + 0.15 / 3 is 0.9.
    expect(narrow).toBeGreaterThan(0.66);
    expect(narrow).toBeLessThan(0.8);
    expect(open).toBeGreaterThan(0.86);
  });

  it('names the rule in the first round of every visit, known or not, and never again', () => {
    // Kill line: the rule line at the start of playRound in src/engine/combat.ts.
    add(testFloor(910, { rule: 'flooded' }));
    for (const known of [[], [910]]) {
      const c = steps(begin(910, walls(), wallSlots, 1, { floorsKnown: known }), 3);
      const lines = c.log.filter((l) => l.text === RULE_LINES.flooded.first);
      expect(lines).toHaveLength(1);
      expect(lines[0].round).toBe(1);
    }
    // A floor with no rule prints none of the lines.
    const plain = texts(steps(begin(1, walls(), wallSlots), 2));
    for (const r of Object.values(RULE_LINES)) expect(plain).not.toContain(r.first);
  });
});

// ----- rule 3: tells -------------------------------------------------------------------

describe('rule 3: tells', () => {
  it('prints one warn line for each kind that acts next round but not every round, and never pauses', () => {
    // Kill line: the tell loop in announce in src/engine/combat.ts.
    add(testFloor(911, { mission: 'survive', roundsTarget: 9, enemies: [{ kind: 'ttide', count: 2 }, { kind: 'tdummy', count: 1 }] }));
    let c = stepClimb(begin(911));
    // After round 1 the tide acts in round 2: one line, though there are two of it.
    expect(roundLines(c, 1).filter((l) => l.kind === 'warn').map((l) => l.text)).toEqual([TIDE_TELL]);
    expect(c.pause ?? null).toBeNull();
    c = stepClimb(c);
    expect(roundLines(c, 2).filter((l) => l.kind === 'warn')).toHaveLength(0);
    c = stepClimb(c);
    expect(roundLines(c, 3).filter((l) => l.kind === 'warn')).toHaveLength(1);
    // A tell is never printed for a kind that acts every round, or for nothing that lives.
    expect(c.log.filter((l) => l.kind === 'warn').every((l) => l.text === TIDE_TELL)).toBe(true);
  });

  it('slackwater and undertow have tells, and the floors that hold them print them', () => {
    // Kill line: the tell of slackwater or undertow in src/engine/floors.ts.
    expect(ENEMIES.slackwater.tell).toBeTruthy();
    expect(ENEMIES.undertow.tell).toBeTruthy();
    for (const kind of ['slackwater', 'undertow'] as const) {
      // The first floor that holds this kind, looked up by its Press, not by its number.
      const floor = FLOORS.find((f) => f.enemies.some((g) => g.kind === kind))!.number;
      const c = steps(begin(floor), 3);
      const warns = c.log.filter((l) => l.kind === 'warn');
      expect(warns.map((l) => l.round)).toEqual([1, 3]);
      expect(warns.every((l) => l.text === ENEMIES[kind].tell)).toBe(true);
    }
  });
});

// ----- rule 4: the keeper's charge -------------------------------------------------------

describe('rule 4: the keeper\'s charge', () => {
  const fronts = () => [makeHero('ana', 'front', 3), makeHero('bo', 'front', 3), makeHero('cy', 'back', 3)];
  const frontSlots = ['ana', 'bo', 'cy'];
  const big = (h: HeroState) => ({ ...h, stats: { ...h.stats, stamina: 60 } });

  it('warns at the end of the stage round before, and pauses', () => {
    // Kill line: the charge loop in announce in src/engine/combat.ts.
    add(testFloor(920, { enemies: [{ kind: 'tkeeper', count: 1 }] }));
    let c = stepClimb(begin(920, fronts().map(big), frontSlots));
    expect(c.log.some((l) => l.kind === 'warn')).toBe(false);
    expect(c.pause ?? null).toBeNull();
    c = stepClimb(c);
    const warn = roundLines(c, 2).filter((l) => l.kind === 'warn');
    expect(warn.map((l) => l.text)).toEqual([KEEPER_WARN]);
    expect(warn[0].actor).toBe('tkeeper_1');
    expect(c.pause).toBe('charge');
    expect(c.done).toBe(false);
  });

  it('lands on every standing hero for power times the charge power, with no roll to hit', () => {
    // Kill line: the landing blow in enemyAct in src/engine/combat.ts.
    add(testFloor(921, { enemies: [{ kind: 'tkeeper', count: 1 }] }));
    const roster = fronts().map(big);
    let c = steps(begin(921, roster, frontSlots), 2);
    const before = c.heroes.map((h) => h.hp);
    c = stepClimb(c);
    const r3 = roundLines(c, 3);
    const lands = r3.findIndex((l) => l.text === KEEPER_LANDS);
    expect(lands).toBeGreaterThanOrEqual(0);
    const hurt = r3.slice(lands + 1, lands + 1 + roster.length);
    for (const [i, h] of roster.entries()) {
      const dmg = Math.max(1, Math.round(40 * 1 * 2 - h.stats.stamina));
      expect(hurt[i].actor).toBe(h.id);
      expect(hurt[i].text).toBe(`${h.name} takes ${dmg}.`);
    }
    expect(c.heroes.every((h, i) => h.hp < before[i])).toBe(true);
    expect(c.pause ?? null).toBeNull();
    // The next charge falls on stage round 6, warned at the end of round 5.
    c = steps(c, 2);
    expect(c.pause).toBe('charge');
    expect(roundLines(c, 5).some((l) => l.text === KEEPER_WARN)).toBe(true);
  });

  it('breaks when a Focus order on the keeper is in force, and the keeper makes one usual attack', () => {
    // Kill line: the struck check in enemyAct in src/engine/combat.ts.
    add(testFloor(922, { enemies: [{ kind: 'tkeeper', count: 1 }] }));
    const c = stepClimb(steps(begin(922, fronts().map(big), frontSlots), 2), { type: 'focus', enemy: 'tkeeper_1' });
    const r3 = roundLines(c, 3);
    expect(r3.some((l) => l.text === KEEPER_BROKEN)).toBe(true);
    expect(r3.some((l) => l.text === KEEPER_LANDS)).toBe(false);
    const keeperBlows = r3.filter((l) => (l.kind === 'hurt' && l.target === 'tkeeper_1') || (l.kind === 'scene' && l.actor === 'tkeeper_1' && l.text.includes('misses')));
    expect(keeperBlows).toHaveLength(1);
    expect(c.ordersLeft).toBe(2);
  });

  it('never lands before stage round 3, and never lands unwarned', () => {
    // Kill line: the sr of 3 or more in chargeRound, and the warned check in enemyAct, in src/engine/combat.ts.
    ENEMIES.tquick = { ...TEST_ENEMIES.tkeeper, kind: 'tquick', charge: { ...TEST_ENEMIES.tkeeper.charge!, every: 2 } };
    try {
      add(testFloor(923, { enemies: [{ kind: 'tquick', count: 1 }] }));
      const c = stepClimb(begin(923, fronts().map(big), frontSlots));
      expect(c.pause ?? null).toBeNull();
      expect(c.log.some((l) => l.kind === 'warn')).toBe(false);
    } finally {
      delete ENEMIES.tquick;
    }
    add(testFloor(924, { enemies: [{ kind: 'tkeeper', count: 1 }] }));
    const atPause = steps(begin(924, fronts().map(big), frontSlots), 2);
    const unwarned: ClimbState = JSON.parse(JSON.stringify(atPause));
    delete unwarned.scratch.e0_warned;
    const after = stepClimb(unwarned);
    expect(texts(after)).not.toContain(KEEPER_LANDS);
    expect(texts(after)).not.toContain(KEEPER_BROKEN);
  });

  it('gives no warning for a keeper that is gone', () => {
    // Kill line: the alive check of the charge loop in announce in src/engine/combat.ts.
    add(testFloor(925, { enemies: [{ kind: 'tkeeper', count: 1 }, { kind: 'tdummy', count: 1 }] }));
    let c = stepClimb(begin(925, fronts().map(big), frontSlots));
    c.enemies[0].alive = false;
    c.enemies[0].hp = 0;
    c = stepClimb(c);
    expect(c.pause ?? null).toBeNull();
    expect(texts(c)).not.toContain(KEEPER_WARN);
  });

  it('counts its rounds from the start of the second stage', () => {
    // Kill line: stageRound in the charge checks of src/engine/combat.ts.
    add(twoStage(926, { mission: 'subjugate', sentence: 'Bring down the keeper.', roundsTarget: null, enemies: [{ kind: 'tkeeper', count: 1 }], maxRounds: 30 }));
    let c = steps(begin(926), 2);
    expect(c.pause).toBe('break');
    expect(c.stageStart).toBe(2);
    c = stepClimb(c);
    expect(c.pause ?? null).toBeNull();
    c = stepClimb(c);
    expect(stageRound(c)).toBe(2);
    expect(c.pause).toBe('charge');
    c = stepClimb(c);
    expect(roundLines(c, 5).some((l) => l.text === KEEPER_LANDS)).toBe(true);
  });

  it('is still eased by a guard on the front row, as every blow is', () => {
    // Kill line: guarded() around the charge damage in enemyAct in src/engine/combat.ts.
    add(testFloor(927, { enemies: [{ kind: 'tkeeper', count: 1 }] }));
    const roster = fronts().map(big);
    const c = steps(begin(927, roster, frontSlots), 2);
    expect(c.pause).toBe('charge');
    // A guard is in force for the front row, cutting each blow by half. The back row is not guarded.
    c.scratch.guardLeft = 2;
    c.scratch.guardCut = 0.5;
    const after = stepClimb(c);
    const r3 = roundLines(after, 3);
    const lands = r3.findIndex((l) => l.text === KEEPER_LANDS);
    expect(lands).toBeGreaterThanOrEqual(0);
    const full = Math.max(1, Math.round(40 * 1 * 2 - 60));
    const took = (id: string) => r3.slice(lands + 1).find((l) => l.kind === 'hurt' && l.actor === id)!.text;
    expect(took('ana')).toBe(`Ana takes ${Math.max(1, Math.round(full * 0.5))}.`);
    expect(took('bo')).toBe(`Bo takes ${Math.max(1, Math.round(full * 0.5))}.`);
    expect(took('cy')).toBe(`Cy takes ${full}.`);
  });

  it('a keeper staggered on the round of its charge does nothing, and the log does not say it was struck all together', () => {
    // Kill line: the line in the stagger branch of enemyAct in src/engine/combat.ts.
    add(testFloor(928, { enemies: [{ kind: 'tkeeper', count: 1 }] }));
    const c = steps(begin(928, fronts().map(big), frontSlots), 2);
    expect(c.pause).toBe('charge');
    c.scratch.e0_stag = 1;
    const after = stepClimb(c);
    const r3 = roundLines(after, 3);
    expect(r3.some((l) => l.text === 'The keeper staggers and does nothing.' || l.text.endsWith('staggers and does nothing.'))).toBe(true);
    expect(r3.some((l) => l.text === KEEPER_BROKEN)).toBe(false);
    expect(r3.some((l) => l.text === KEEPER_LANDS)).toBe(false);
    expect(r3.some((l) => l.text === 'The blow it gathered does not come.')).toBe(true);
  });

  it('knows when a Focus on the keeper still holds for the round of the blow', () => {
    // Kill line: chargeAnswered in src/engine/combat.ts.
    add(testFloor(929, { enemies: [{ kind: 'tkeeper', count: 1 }, { kind: 'tdummy', count: 1 }] }));
    const plain = steps(begin(929, fronts().map(big), frontSlots), 2);
    expect(plain.pause).toBe('charge');
    expect(chargeAnswered(plain)).toBe(false);
    const early = stepClimb(stepClimb(begin(929, fronts().map(big), frontSlots)), { type: 'focus', enemy: 'tkeeper_1' });
    expect(early.pause).toBe('charge');
    expect(chargeAnswered(early)).toBe(true);
    // A Focus on another shape does not answer it.
    const other = stepClimb(stepClimb(begin(929, fronts().map(big), frontSlots)), { type: 'focus', enemy: 'tdummy_1' });
    expect(other.pause).toBe('charge');
    expect(chargeAnswered(other)).toBe(false);
    // A Focus given three rounds before has run out by the blow.
    const old = stepClimb(stepClimb(begin(929, fronts().map(big), frontSlots), { type: 'focus', enemy: 'tkeeper_1' }));
    expect(old.pause).toBe('charge');
    expect(chargeAnswered(old)).toBe(true);
    const ran: ClimbState = JSON.parse(JSON.stringify(old));
    ran.scratch.focusLeft = 0;
    expect(chargeAnswered(ran)).toBe(false);
  });
});

// ----- rule 5: two stages -----------------------------------------------------------------

describe('rule 5: two stages', () => {
  const second = { mission: 'subjugate' as const, sentence: 'Clear what waits beyond.', roundsTarget: null, enemies: [{ kind: 'tdummy', count: 2 }], wardHp: 77, maxRounds: 30 };

  it('meets the first task, reports how each hero stands, and sets out the second', () => {
    // Kill line: nextStage in src/engine/combat.ts.
    add(twoStage(930, second));
    let c = stepClimb(begin(930));
    c.heroes[2].hp = 0;
    c.heroes[2].downed = true;
    c.ordersLeft = 1;
    c.scratch.heldHero = 1;
    c.scratch.heldLeft = 2;
    c = stepClimb(c);
    expect(c.done).toBe(false);
    expect(c.cleared).toBe(false);
    expect(c.stage).toBe(2);
    expect(c.stageStart).toBe(2);
    expect(c.pause).toBe('break');
    const r2 = roundLines(c, 2);
    const at = r2.findIndex((l) => l.text === 'The party has held for 2 rounds. The water drops.');
    expect(at).toBeGreaterThanOrEqual(0);
    expect(r2[at].kind).toBe('objective');
    const stand = r2.slice(at + 1, at + 4);
    expect(stand.map((l) => l.kind)).toEqual(['stage', 'stage', 'stage']);
    expect(stand[0].text).toBe(`Ana stands, ${c.heroes[0].hp} of ${c.heroes[0].maxHp}.`);
    expect(stand[2].text).toBe('Cy is down.');
    expect(r2.some((l) => l.kind === 'stage' && l.text === 'The second task: Clear what waits beyond.')).toBe(true);
    // What was left of the first stage leaves. The second stage's enemies come after, with keys that do not repeat.
    expect(c.enemies.map((e) => [e.key, e.alive, e.stage])).toEqual([
      ['ttide_1', false, undefined], ['tdummy_1', false, undefined], ['tdummy_2', true, 2], ['tdummy_3', true, 2],
    ]);
    // The task's numbers start again, one order comes back, and everything else carries on.
    expect(c.scratch.killableStart).toBe(2);
    expect(c.scratch.ward).toBe(77);
    expect(c.scratch.wardMax).toBe(77);
    expect(c.ordersLeft).toBe(2);
    expect(c.heroes[2].downed).toBe(true);
    expect(c.scratch.heldHero).toBe(1);
    expect(c.scratch.heldLeft).toBe(1);
    // There is no clear and no hidden goal yet.
    expect(texts(c)).not.toContain('A test mark is seen.');
  });

  it('gives back one order up to three, never more', () => {
    // Kill line: the order given back in nextStage in src/engine/combat.ts.
    add(twoStage(931, second));
    const c = steps(begin(931), 2);
    expect(c.ordersLeft).toBe(3);
  });

  it('starts the second stage at once when the first task is met in the middle of a round', () => {
    // Kill line: the check of the stage before in playRound in src/engine/combat.ts.
    add(testFloor(932, {
      enemies: [{ kind: 'tweak', count: 1 }],
      second: { mission: 'explore', sentence: 'Mark the weak points beyond.', roundsTarget: 3, enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 30 },
    }));
    const c = stepClimb(begin(932));
    expect(c.stage).toBe(2);
    expect(c.pause).toBe('break');
    expect(texts(c)).toContain('The first task is done.');
    expect(texts(c)).not.toContain('Floor 932 is clear.');
    // No weak point is marked for a stage that has not played a round.
    expect(c.scratch.points).toBe(0);
    // Explore counts in stage rounds: one point after each stage round here.
    const on = steps(c, 1);
    expect(on.scratch.points).toBe(1);
  });

  it('ends the round where the first task is met: no tell, no warning, and the marks and the Focus order are reset', () => {
    // Kill line: the early return after a stage change in playRound, and the resets in nextStage, in src/engine/combat.ts.
    add(testFloor(938, {
      enemies: [{ kind: 'tweak', count: 1 }, { kind: 'tdummy', count: 1 }],
      second: { mission: 'subjugate', sentence: 'Clear the rest.', roundsTarget: null, enemies: [{ kind: 'ttide', count: 1 }, { kind: 'tdummy', count: 1 }], maxRounds: 30 },
    }));
    let c = begin(938);
    // Only the weakling is in the way: the dummy is out of the count, so one blow meets the first task.
    c.enemies[1].alive = false;
    c.scratch.e0_mark = 2;
    c.scratch.e1_mark = 2;
    c.scratch.coverHero = 1;
    c.scratch.coverLeft = 2;
    c = stepClimb(c, { type: 'focus', enemy: 'tweak_1' });
    // The timers still run down for the round that ended early.
    expect(c.scratch.coverLeft).toBe(1);
    expect(c.stage).toBe(2);
    expect(c.log.filter((l) => l.kind === 'warn')).toHaveLength(0);
    expect(c.scratch.e0_mark).toBe(0);
    expect(c.scratch.e1_mark).toBe(0);
    expect(c.scratch.focusLeft).toBe(0);
    expect(c.scratch.focusEnemy).toBe(-1);
    // The actors who had not moved lost their turn: only one blow was struck in round 1.
    expect(roundLines(c, 1).filter(heroAction)).toHaveLength(1);
  });

  it('a round that ends at the break prints no tell, even for a kind that acts next round', () => {
    // Kill line: the stage check before announce in playRound in src/engine/combat.ts.
    add(twoStage(939, { mission: 'survive', sentence: 'Hold again.', roundsTarget: 9, enemies: [{ kind: 'ttide', count: 1 }, { kind: 'tdummy', count: 1 }], maxRounds: 30 }, { roundsTarget: 3 }));
    const c = steps(begin(939), 3);
    expect(c.pause).toBe('break');
    // The tide of the second stage acts in round 4, but the round of the break tells nothing.
    expect(roundLines(c, 3).filter((l) => l.kind === 'warn')).toHaveLength(0);
    // A later round that is no break tells again: round 6 is the tide's next turn.
    const on = steps(c, 2);
    expect(roundLines(on, 5).filter((l) => l.kind === 'warn').map((l) => l.text)).toEqual([TIDE_TELL]);
  });

  it('reads the task, the target and the round limit of the stage being played, in stage rounds', () => {
    // Kill line: stageOf and stageRound in endOfRound in src/engine/combat.ts.
    add(twoStage(933, { mission: 'survive', sentence: 'Hold again.', roundsTarget: 3, enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 30 }));
    let c = steps(begin(933), 2);
    c = steps(c, 2);
    expect(c.done).toBe(false);
    c = stepClimb(c);
    expect(c.done).toBe(true);
    expect(c.cleared).toBe(true);
    expect(texts(c)).toContain('The party has held for 3 rounds. The water drops.');
    expect(texts(c)).toContain('A test mark is seen.');

    add(twoStage(934, { mission: 'survive', sentence: 'Hold too long.', roundsTarget: 50, enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 3 }));
    let t = steps(begin(934), 2);
    t = steps(t, 2);
    expect(t.done).toBe(false);
    t = stepClimb(t);
    expect(t.done).toBe(true);
    expect(t.cleared).toBe(false);
    expect(t.scratch.timedOut).toBe(1);
  });

  it('a failure in the second stage fails the floor', () => {
    // Kill line: checkNow for the stage being played in src/engine/combat.ts.
    add(twoStage(935, second));
    const c = steps(begin(935), 2);
    for (const h of c.heroes) {
      h.hp = 0;
      h.downed = true;
    }
    const end = stepClimb(c);
    expect(end.done).toBe(true);
    expect(end.cleared).toBe(false);
    expect(texts(end)).toContain('Nobody is left standing.');
  });

  it('a ward of the second stage that breaks fails the floor', () => {
    // Kill line: stage.wardHp in checkNow in src/engine/combat.ts.
    add(twoStage(936, { mission: 'defend', sentence: 'Keep the post.', roundsTarget: 8, enemies: [{ kind: 'tdummy', count: 1 }], wardHp: 50, maxRounds: 30 }));
    const c = steps(begin(936), 2);
    c.scratch.ward = 0;
    const end = stepClimb(c);
    expect(end.done).toBe(true);
    expect(end.cleared).toBe(false);
    expect(texts(end)).toContain('The brace post breaks. The floor is lost.');
  });

  it('names an enemy of the second stage only when that stage is known', () => {
    // Kill line: known2 in enemyLabel in src/engine/combat.ts.
    add(twoStage(937, second));
    const unknown = stepClimb(steps(begin(937, walls(), wallSlots, 1, { floorsKnown: [937] }), 2), { type: 'focus', enemy: 'tdummy_2' });
    expect(texts(unknown)).toContain('Order: everyone on a test shape.');
    expect(texts(unknown)).toContain('Nobody has come home from past this point. Nobody knows what waits.');
    const known = stepClimb(steps(begin(937, walls(), wallSlots, 1, { floorsKnown: [937], stagesKnown: [937] }), 2), { type: 'focus', enemy: 'tdummy_2' });
    expect(texts(known)).toContain('Order: everyone on Dummy 1.');
    expect(texts(known)).toContain('The Press waits here: 2 Dummies.');
  });
});

// ----- rule 6: pauses -------------------------------------------------------------------

describe('rule 6: pauses', () => {
  const second = { mission: 'subjugate' as const, sentence: 'Clear what waits beyond.', roundsTarget: null, enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 30 };

  it('skipping stops at a pause, keeps the orders, and does nothing while paused', () => {
    // Kill line: the pause checks in skipClimb in src/engine/combat.ts.
    add(twoStage(940, second));
    const c = skipClimb(begin(940));
    expect(c.pause).toBe('break');
    expect(c.round).toBe(2);
    expect(c.ordersLeft).toBe(3);
    expect(texts(c)).toContain('The climb plays on until something needs the Master.');
    expect(skipClimb(c)).toEqual(c);
    // A climb round clears the pause and plays on.
    const on = stepClimb(c);
    expect(on.pause ?? null).toBeNull();
    expect(on.round).toBe(3);
  });

  it('skipping a floor that cannot pause reads and works as before', () => {
    // Kill line: the canPause branch in skipClimb in src/engine/combat.ts.
    const c = skipClimb(begin(1));
    expect(c.done).toBe(true);
    expect(c.ordersLeft).toBe(0);
    expect(texts(c)).toContain('The rest of the climb plays out. Unused orders are lost.');
    expect(texts(c)).not.toContain('The climb plays on until something needs the Master.');
  });

  it('a climb round at a charge pause clears it and applies its order', () => {
    // Kill line: the pause cleared in stepClimb in src/engine/combat.ts.
    add(testFloor(941, { enemies: [{ kind: 'tkeeper', count: 1 }] }));
    const s0 = step(hall([wall('ana'), wall('bo', 'back')], 1, { highestFloor: 940 }), { type: 'enterClimb', setup: setupOf(941, ['ana', '', 'bo'], 'ana') });
    const paused = step(s0, { type: 'climbSkip' });
    expect(paused.climb!.pause).toBe('charge');
    expect(step(paused, { type: 'climbSkip' })).toBe(paused);
    expect(step(paused, { type: 'climbRound', order: { type: 'fallBack' } })).toBe(paused);
    const on = step(paused, { type: 'climbRound', order: { type: 'focus', enemy: 'tkeeper_1' } });
    expect(on.climb!.pause ?? null).toBeNull();
    expect(on.climb!.round).toBe(3);
    expect(on.climb!.ordersLeft).toBe(2);
    expect(on.climb!.log.some((l) => l.text === KEEPER_BROKEN)).toBe(true);
  });

  it('falls back at the break at no cost in orders, as a return the Master called', () => {
    // Kill line: the fallBack branch in stepClimb in src/engine/combat.ts.
    add(twoStage(942, second));
    const s0 = step(hall(walls(), 1, { highestFloor: 941 }), { type: 'enterClimb', setup: setupOf(942, wallSlots, 'ana') });
    expect(step(s0, { type: 'climbRound', order: { type: 'fallBack' } })).toBe(s0);
    const atBreak = step(s0, { type: 'climbSkip' });
    expect(atBreak.climb!.pause).toBe('break');
    const back = step(atBreak, { type: 'climbRound', order: { type: 'fallBack' } });
    expect(back.climb!.done).toBe(true);
    expect(back.climb!.retreated).toBe(true);
    expect(back.climb!.cleared).toBe(false);
    expect(back.climb!.ordersLeft).toBe(3);
    expect(back.climb!.round).toBe(2);
    const told = step(back, { type: 'climbConclude' });
    expect(told.lastResult!.outcome.calledBack).toBe(true);
    expect(told.lastResult!.outcome.cleared).toBe(false);
    // Falling back anywhere but the break does nothing.
    const notPaused = stepClimb(begin(942));
    expect(stepClimb(notPaused, { type: 'fallBack' })).toEqual(notPaused);
  });

  it('a retreat at the break still costs an order', () => {
    // Kill line: the retreat case of applyOrder in src/engine/combat.ts.
    add(twoStage(943, second));
    const c = stepClimb(steps(begin(943), 2), { type: 'retreat' });
    expect(c.done).toBe(true);
    expect(c.retreated).toBe(true);
    expect(c.ordersLeft).toBe(2);
  });

  it('a scout run that is skipped stops at a pause too', () => {
    // Kill line: the pause check in the scout skip of climbSkip in src/engine/game.ts.
    add(testFloor(944, { enemies: [{ kind: 'tkeeper', count: 1 }] }));
    const roster = [wall('ana'), wall('sky', 'scout')];
    const s0 = step(hall(roster, 1, { highestFloor: 943 }), { type: 'enterClimb', setup: setupOf(944, ['ana', '', 'sky'], 'ana', { scout: true }) });
    const s1 = step(s0, { type: 'climbSkip' });
    expect(s1.climb!.pause).toBe('charge');
    expect(s1.climb!.done).toBe(false);
    expect(step(s1, { type: 'climbSkip' })).toBe(s1);
    // The next round answers the pause, and the scouts come home as a scout run does.
    const s2 = step(s1, { type: 'climbRound' });
    expect(s2.climb!.done).toBe(true);
    expect(s2.climb!.retreated).toBe(true);
  });

  it('a scout run at the break goes home at no cost: going on never turns into a paid retreat', () => {
    // Kill line: the break check in advanceClimb in src/engine/game.ts.
    add(twoStage(945, second));
    const roster = [wall('ana'), wall('sky', 'scout')];
    const s0 = step(hall(roster, 1, { highestFloor: 944 }), { type: 'enterClimb', setup: setupOf(945, ['ana', '', 'sky'], 'ana', { scout: true }) });
    const s1 = step(step(s0, { type: 'climbRound' }), { type: 'climbRound' });
    expect(s1.climb!.pause).toBe('break');
    expect(s1.climb!.round).toBeGreaterThanOrEqual(2);
    const orders = s1.climb!.ordersLeft;
    const s2 = step(s1, { type: 'climbRound' });
    expect(s2.climb!.done).toBe(true);
    expect(s2.climb!.retreated).toBe(true);
    expect(s2.climb!.ordersLeft).toBe(orders);
    expect(s2.climb!.round).toBe(s1.climb!.round);
    // An order the Master gives at the break is still the Master's.
    const s3 = step(s1, { type: 'climbRound', order: { type: 'retreat' } });
    expect(s3.climb!.ordersLeft).toBe(orders - 1);
  });
});

// ----- rule 7: escape ---------------------------------------------------------------------

describe('rule 7: escape', () => {
  const escape = (n: number) => testFloor(n, { mission: 'escape', sentence: 'Get through before the way closes.', roundsTarget: 3, enemies: [{ kind: 'tdummy', count: 4 }] });

  it('clears at the end of a round when half or fewer of the killable Press is left', () => {
    // Kill line: the escape case of endOfRound in src/engine/combat.ts.
    add(escape(950));
    let c = stepClimb(begin(950));
    expect(c.done).toBe(false);
    c.enemies[0].alive = false;
    c.enemies[1].alive = false;
    c = stepClimb(c);
    expect(c.done).toBe(true);
    expect(c.cleared).toBe(true);
    expect(c.log[c.log.length - 1].text).toBe('The way through is open. The party gets past.');
  });

  it('clears at once when nothing killable is left', () => {
    // Kill line: the generic clear in checkNow in src/engine/combat.ts.
    add(escape(951));
    const c = begin(951);
    for (const e of c.enemies) e.alive = false;
    const end = stepClimb(c);
    expect(end.cleared).toBe(true);
    expect(texts(end)).toContain('Floor 951 is clear.');
  });

  it('is lost when the stage round reaches the target first: the way out closes', () => {
    // Kill line: the fail of the escape case in endOfRound in src/engine/combat.ts.
    add(escape(952));
    let c = steps(begin(952), 2);
    expect(c.done).toBe(false);
    c = stepClimb(c);
    expect(c.done).toBe(true);
    expect(c.cleared).toBe(false);
    expect(c.round).toBe(3);
    expect(c.log[c.log.length - 1].text).toBe('The way out closes. The floor is lost.');
  });
});

// ----- a round limit is told ----------------------------------------------------------------

describe('a stage that ends after a count of rounds says so', () => {
  const keepWalls = (n: number, extra: Partial<FloorDef>) => testFloor(n, { enemies: [{ kind: 'tdummy', count: 2 }], ...extra });
  const warnsOf = (c: ClimbState) => c.log.filter((l) => l.kind === 'warn' && /^Two rounds are left/.test(l.text));

  it('a round limit under the told limit is said as the climb begins, and warned of once when two rounds are left', () => {
    // Kill line: the limit line in startClimb, and the limit warning in announce, in src/engine/combat.ts.
    add(keepWalls(960, { maxRounds: 7 }));
    const c0 = begin(960);
    expect(texts(c0)).toContain('The party can stay 7 rounds here. Then it has to fall back.');
    let c = steps(c0, 4);
    expect(warnsOf(c)).toHaveLength(0);
    c = stepClimb(c);
    expect(warnsOf(c).map((l) => [l.round, l.text])).toEqual([[5, 'Two rounds are left. Then the party has to fall back.']]);
    // A warning never pauses.
    expect(c.pause ?? null).toBeNull();
    c = steps(c, 2);
    expect(c.done).toBe(true);
    expect(c.log[c.log.length - 1].text).toBe('The Press does not tire. The party has to fall back.');
    expect(warnsOf(c)).toHaveLength(1);
  });

  it('an escape says how long the way stays open, and warns when two rounds are left', () => {
    // Kill line: the escape branch of stageLimit in src/engine/combat.ts.
    add(keepWalls(961, { mission: 'escape', sentence: 'Get through before the way closes.', roundsTarget: 4, maxRounds: 30, enemies: [{ kind: 'tdummy', count: 4 }] }));
    const c0 = begin(961);
    expect(texts(c0)).toContain('The way out stays open for 4 rounds.');
    let c = stepClimb(c0);
    expect(warnsOf(c)).toHaveLength(0);
    c = stepClimb(c);
    expect(warnsOf(c).map((l) => [l.round, l.text])).toEqual([[2, 'Two rounds are left before the way out closes.']]);
    c = steps(c, 2);
    expect(c.log[c.log.length - 1].text).toBe('The way out closes. The floor is lost.');
    expect(warnsOf(c)).toHaveLength(1);
  });

  it('a floor whose limit is the told limit or more, and no escape, says nothing of rounds', () => {
    add(keepWalls(962, { maxRounds: TOLD_LIMIT }), keepWalls(963, { maxRounds: 30 }));
    for (const n of [962, 963]) {
      const c = steps(begin(n), TOLD_LIMIT - 1);
      expect(texts(c).some((t) => /rounds here|stays open|Two rounds are left/.test(t)), `floor ${n}`).toBe(false);
    }
  });

  it('the second stage says its own limit at the break, and counts it in stage rounds', () => {
    // Kill line: the limit line in nextStage in src/engine/combat.ts.
    add(twoStage(964, { mission: 'subjugate', sentence: 'Clear what waits.', roundsTarget: null, enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 5 }));
    let c = steps(begin(964), 2);
    expect(c.pause).toBe('break');
    const at = roundLines(c, 2).map((l) => l.text);
    expect(at).toContain('The party can stay 5 rounds here. Then it has to fall back.');
    // The first stage, with no limit under the told one, said nothing of rounds.
    expect(roundLines(c, 0).some((l) => /rounds here/.test(l.text))).toBe(false);
    c = steps(c, 3);
    expect(warnsOf(c).map((l) => l.round)).toEqual([5]);
  });

  it('every real floor that ends by a count of rounds says it, in either stage', () => {
    // Looked up by what each stage holds, never by its number.
    for (const f of FLOORS.filter((x) => x.number < 900)) {
      for (const st of [f, ...(f.second ? [f.second] : [])]) {
        const limit = stageLimit(st);
        const ends = (st.mission === 'escape' && (st.roundsTarget ?? 0) > 0) || st.maxRounds < TOLD_LIMIT;
        expect(!!limit, `floor ${f.number}`).toBe(ends);
        if (limit) {
          expect(limitLine(limit)).toMatch(/\d+ rounds/);
          expect(limitWarn(limit)).toMatch(/^Two rounds are left/);
        }
      }
    }
    // The first stage line is in the log of a real climb on such a floor.
    const timed = FLOORS.find((f) => f.number < 900 && stageLimit(f) !== null);
    if (timed) {
      const roster = [wall('ana'), wall('bo'), wall('cy', 'back')];
      const slots = timed.rule === 'narrow' ? ['ana', '', 'bo', 'cy', ''] : ['ana', 'bo', 'cy', '', ''];
      const c = startClimb(hall(roster, 1, { highestFloor: timed.number - 1 }), setupOf(timed.number, slots, 'ana'));
      expect(texts(c)).toContain(limitLine(stageLimit(timed)!));
    }
  });
});

// ----- rules 8 to 10: what comes home, the bonus, a second clear -----------------------------

/** A finished climb on a floor, built by hand: cleared or not, with chosen heroes downed and the dice for their checks. */
function finished(state: GameState, floor: number, slots: string[], opts: { cleared: boolean; downed?: string[]; rng?: number; stage?: 1 | 2 }): ClimbState {
  const c = startClimb(state, setupOf(floor, slots, slots.find((x) => x)!));
  for (const h of c.heroes) if (opts.downed?.includes(h.id)) {
    h.hp = 0;
    h.downed = true;
  }
  c.round = 3;
  c.done = true;
  c.cleared = opts.cleared;
  if (opts.stage) c.stage = opts.stage;
  if (opts.rng !== undefined) c.rng = seedRng(opts.rng);
  return c;
}

/** A seed whose first death check at this chance ends as asked. */
function seedFor(chance: number, survived: boolean): number {
  for (let s = 1; s < 10000; s++) if (rollDeathCheck('x', chance, seedRng(s))[0].survived === survived) return s;
  throw new Error('no seed');
}

describe('rule 8: what comes home', () => {
  it('knows the second stage of a floor once a climb reached it and someone came home', () => {
    // Kill line: revealsSecond in concludeClimb and stagesKnown in applyClimb in src/engine/combat.ts.
    add(twoStage(960, { mission: 'subjugate', sentence: 'Clear the rest.', roundsTarget: null, enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 30 }));
    const s0 = hall(walls(), 1, { highestFloor: 959 });
    const reached = concludeClimb(s0, finished(s0, 960, wallSlots, { cleared: false, stage: 2 }));
    expect(reached.revealsSecond).toBe(true);
    const after = applyClimb(s0, reached, ['Ana', 'Bo', 'Cy']);
    expect(after.stagesKnown).toEqual([960]);
    expect(after.floorsKnown).toEqual([960]);
    // A first stage alone, or a wipe in the second, brings no second stage home.
    expect(concludeClimb(s0, finished(s0, 960, wallSlots, { cleared: false })).revealsSecond).toBe(false);
    const wipe = finished(s0, 960, ['ana'], { cleared: false, stage: 2, downed: ['ana'], rng: seedFor(50, false) });
    const lost = concludeClimb(s0, wipe);
    expect(lost.checks.map((k) => k.survived)).toEqual([false]);
    expect(lost.revealsSecond).toBe(false);
    expect(applyClimb(s0, lost, ['Ana']).stagesKnown).toEqual([]);
    // The card still has to say that the first task was done, so the outcome says apart where the climb ended.
    // Kill line: reachedSecond in concludeClimb in src/engine/combat.ts.
    expect(lost.reachedSecond).toBe(true);
    expect(reached.reachedSecond).toBe(true);
    expect(concludeClimb(s0, finished(s0, 960, wallSlots, { cleared: false })).reachedSecond).toBe(false);
    // Falling back at the break brings nothing of the second stage home: nobody fought a round of it.
    // Kill line: the stageRound part of revealsSecond in concludeClimb in src/engine/combat.ts.
    const atBreak = play(step(s0, { type: 'enterClimb', setup: setupOf(960, wallSlots, 'ana') }), [{ type: 'climbSkip' }]);
    expect(atBreak.climb!.pause).toBe('break');
    const back = play(atBreak, [{ type: 'climbRound', order: { type: 'fallBack' } }, { type: 'climbConclude' }]);
    expect(back.lastResult!.outcome.revealsSecond).toBe(false);
    expect(back.lastResult!.outcome.reachedSecond).toBe(true);
    expect(back.stagesKnown).toEqual([]);
    expect(back.floorsKnown).toEqual([960]);
    // One round into the second stage and then called home: now they have seen it.
    const fought = play(atBreak, [{ type: 'climbRound' }, { type: 'climbRound', order: { type: 'retreat' } }, { type: 'climbConclude' }]);
    expect(fought.lastResult!.outcome.retreated).toBe(true);
    expect(fought.stagesKnown).toEqual([960]);
  });

  it('a cleared landing shows the first stage of the floor it shows, and only that', () => {
    // Kill line: showsFloor in concludeClimb and applyClimb in src/engine/combat.ts.
    add(testFloor(961, { beat: 'landing', shows: 962 }), twoStage(962, { mission: 'subjugate', sentence: 'x', roundsTarget: null, enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 30 }));
    const s0 = hall(walls(), 1, { highestFloor: 960 });
    const out = concludeClimb(s0, finished(s0, 961, wallSlots, { cleared: true }));
    expect(out.showsFloor).toBe(962);
    const after = applyClimb(s0, out, ['Ana', 'Bo', 'Cy']);
    expect(after.floorsKnown.sort()).toEqual([961, 962]);
    expect(after.stagesKnown).toEqual([]);
    // Not cleared, nothing shown.
    expect(concludeClimb(s0, finished(s0, 961, wallSlots, { cleared: false })).showsFloor).toBeNull();
    // A floor that is no landing shows nothing.
    expect(concludeClimb(s0, finished(s0, 962, wallSlots, { cleared: true, stage: 2 })).showsFloor).toBeNull();
  });
});

describe('rule 9: the bonus for bringing everyone home', () => {
  it('pays once, on the first clear where nobody died, and remembers it', () => {
    // Kill line: bonus in concludeClimb, and cleanPaid in applyClimb, in src/engine/combat.ts.
    add(testFloor(970, { cleanPay: 15 }));
    const s0 = hall(walls(), 1, { highestFloor: 969, keystones: 0 });
    const first = concludeClimb(s0, finished(s0, 970, wallSlots, { cleared: true }));
    expect(first.bonus).toBe(15);
    const s1 = applyClimb(s0, first, ['Ana', 'Bo', 'Cy']);
    expect(s1.keystones).toBe(5 + 15);
    expect(s1.cleanPaid).toEqual([970]);
    const again = concludeClimb(s1, finished(s1, 970, wallSlots, { cleared: true }));
    expect(again.bonus).toBe(0);
    expect(applyClimb(s1, again, ['Ana', 'Bo', 'Cy']).keystones).toBe(s1.keystones);
  });

  it('is not paid when someone died, and is paid on a later clear where nobody did', () => {
    // Kill line: nobodyDied in concludeClimb in src/engine/combat.ts.
    add(testFloor(971, { cleanPay: 15 }));
    const s0 = hall(walls(), 1, { highestFloor: 970, keystones: 0 });
    const chance = 50;
    const died = concludeClimb(s0, finished(s0, 971, wallSlots, { cleared: true, downed: ['bo'], rng: seedFor(chance, false) }));
    expect(died.checks.some((k) => !k.survived)).toBe(true);
    expect(died.bonus).toBe(0);
    const s1 = applyClimb(s0, died, ['Ana', 'Bo', 'Cy']);
    expect(s1.cleanPaid).toEqual([]);
    // A second clear with everyone home pays it: the bonus is paid on the first clean clear, first or later.
    const later = concludeClimb(s1, finished(s1, 971, ['ana', '', 'cy'], { cleared: true }));
    expect(later.repeat).toBe(true);
    expect(later.bonus).toBe(15);
    expect(later.keystones).toBe(0);
    expect(applyClimb(s1, later, ['Ana', 'Cy']).keystones).toBe(s1.keystones + 15);
  });

  it('counts someone who went down and was carried home alive', () => {
    add(testFloor(972, { cleanPay: 15 }));
    const s0 = hall(walls(), 1, { highestFloor: 971 });
    const out = concludeClimb(s0, finished(s0, 972, wallSlots, { cleared: true, downed: ['bo'], rng: seedFor(50, true) }));
    expect(out.checks.map((k) => k.survived)).toEqual([true]);
    expect(out.bonus).toBe(15);
  });

  it('pays nothing on a floor with no bonus, or on a climb that is not a clear', () => {
    add(testFloor(973, { cleanPay: 15 }));
    const s0 = hall(walls(), 1, { highestFloor: 972 });
    expect(concludeClimb(s0, finished(s0, 973, wallSlots, { cleared: false })).bonus).toBe(0);
    const s1 = hall(walls(), 1);
    expect(concludeClimb(s1, finished(s1, 1, wallSlots, { cleared: true })).bonus).toBe(0);
  });
});

describe('rule 10: a second clear', () => {
  it('pays no grit and no keystones, and teaches only those at or under the level line', () => {
    // Kill line: repeat and the level line in concludeClimb in src/engine/combat.ts.
    add(testFloor(980, { levelLine: 4 }));
    const roster = [wall('ana'), wall('bo', 'back'), wall('cy', 'back')].map((h, i) => ({ ...h, level: [3, 4, 5][i] }));
    const first = hall(roster, 1, { highestFloor: 979 });
    const out1 = concludeClimb(first, finished(first, 980, wallSlots, { cleared: true }));
    expect(out1.repeat).toBe(false);
    expect(out1.grit).toBe(100);
    expect(out1.keystones).toBe(5);
    expect(out1.xp).toEqual({ ana: 50, bo: 50, cy: 50 });

    const again = hall(roster, 1, { highestFloor: 980 });
    const out2 = concludeClimb(again, finished(again, 980, wallSlots, { cleared: true }));
    expect(out2.repeat).toBe(true);
    expect(out2.firstClear).toBe(false);
    expect(out2.grit).toBe(0);
    expect(out2.keystones).toBe(0);
    expect(out2.xp).toEqual({ ana: 50, bo: 50, cy: 0 });
    // A climb that is not a clear is no second clear.
    expect(concludeClimb(again, finished(again, 980, wallSlots, { cleared: false })).repeat).toBe(false);
  });

  it('grows no bond between two heroes, turns no day and lifts no mood', () => {
    // Kill line: the firstClear check on pair bonds in applyClimb in src/engine/combat.ts.
    add(testFloor(981));
    const s0 = hall(walls(), 1, { highestFloor: 981, day: 4 });
    const out = concludeClimb(s0, finished(s0, 981, wallSlots, { cleared: true }));
    const after = applyClimb(s0, out, ['Ana', 'Bo', 'Cy']);
    expect(after.pairBonds).toEqual({});
    expect(after.roster.map((h) => h.morale)).toEqual(s0.roster.map((h) => h.morale));
    // A first clear grows them.
    const s1 = hall(walls(), 1, { highestFloor: 980 });
    const firstOut = concludeClimb(s1, finished(s1, 981, wallSlots, { cleared: true }));
    expect(applyClimb(s1, firstOut, ['Ana', 'Bo', 'Cy']).pairBonds['ana|bo']).toBe(1);
    // Through the game: the day stays.
    const told = play(s0, [{ type: 'enterClimb', setup: setupOf(1, wallSlots, 'ana') }, { type: 'climbSkip' }, { type: 'climbConclude' }]);
    if (told.lastResult!.outcome.cleared) expect(told.day).toBe(4);
  });
});

// ----- rule 11: the level line -------------------------------------------------------------

describe('rule 11: the level line', () => {
  it('is 2 plus the level a fresh three star reaches from the first clears of every floor below', () => {
    // Kill line: the levelLine of any floor in src/engine/floors.ts.
    const fresh = makeHero('fresh', 'front', 3);
    for (const f of FLOORS) {
      const below = FLOORS.filter((g) => g.number < f.number).reduce((sum, g) => sum + g.rewards.xp, 0);
      expect(f.levelLine, `floor ${f.number}`).toBe(2 + levelAfter(fresh, below));
    }
  });
});

// ----- rule 12: saves -----------------------------------------------------------------------

describe('rule 12: saves', () => {
  const second = { mission: 'subjugate' as const, sentence: 'Clear what waits beyond.', roundsTarget: null, enemies: [{ kind: 'tkeeper', count: 1 }], maxRounds: 30 };

  /** Saves the game as text, reads it back through the save port, and checks both play on the same. */
  function roundTrip(s: GameState): void {
    const text = saveGame(s);
    const loaded = loadGame(text)!;
    expect(loaded).toEqual(s);
    const read = readSave(text);
    expect(read.ok).toBe(true);
    const on = (g: GameState) => play(g, [{ type: 'climbRound' }, { type: 'climbSkip' }, { type: 'climbRound' }, { type: 'climbSkip' }, { type: 'climbRound' }]);
    expect(on(loaded)).toEqual(on(s));
  }

  it('a climb saved at a charge pause, at the break, and in the second stage reads back and plays on the same', () => {
    // Kill line: stageSound in climbFrom in src/engine/game.ts.
    add(testFloor(990, { enemies: [{ kind: 'tkeeper', count: 1 }] }), twoStage(991, second));
    const roster = [makeHero('ana', 'front', 3, { stats: { strength: 1, intelligence: 1, stamina: 60, agility: 10 } }), wall('bo', 'back'), wall('cy', 'back')];
    const charge = step(step(hall(roster, 2, { highestFloor: 989 }), { type: 'enterClimb', setup: setupOf(990, wallSlots, 'ana') }), { type: 'climbSkip' });
    expect(charge.climb!.pause).toBe('charge');
    roundTrip(charge);
    const brk = step(step(hall(walls(), 3, { highestFloor: 990 }), { type: 'enterClimb', setup: setupOf(991, wallSlots, 'ana') }), { type: 'climbSkip' });
    expect(brk.climb!.pause).toBe('break');
    roundTrip(brk);
    const inTwo = step(brk, { type: 'climbRound' });
    expect(inTwo.climb!.stage).toBe(2);
    roundTrip(inTwo);
  });

  it('drops a saved climb that is in a second stage on a floor with none, or holds a stage or pause it cannot read', () => {
    // Kill line: stageSound in climbFrom in src/engine/game.ts.
    const s = step(hall(walls(), 1), { type: 'enterClimb', setup: setupOf(1, wallSlots, 'ana') });
    const withClimb = (change: (c: Record<string, unknown>) => void) => {
      const data = JSON.parse(saveGame(s));
      change(data.climb);
      return loadGame(JSON.stringify(data))!;
    };
    expect(withClimb(() => {}).climb).not.toBeNull();
    expect(withClimb((c) => (c.stage = 2)).climb).toBeNull();
    expect(withClimb((c) => (c.stage = 3)).climb).toBeNull();
    expect(withClimb((c) => (c.stage = 'one')).climb).toBeNull();
    expect(withClimb((c) => (c.pause = 'nap')).climb).toBeNull();
    expect(withClimb((c) => (c.stageStart = 5)).climb).toBeNull();
    expect(withClimb((c) => (c.stageStart = -1)).climb).toBeNull();
    expect(withClimb((c) => { c.stage = 1; c.pause = null; c.stageStart = 0; }).climb).not.toBeNull();
    add(twoStage(992, second));
    const boss = step(hall(walls(), 1, { highestFloor: 991 }), { type: 'enterClimb', setup: setupOf(992, wallSlots, 'ana') });
    const data = JSON.parse(saveGame(boss));
    data.climb.stage = 2;
    data.climb.stageStart = 0;
    expect(loadGame(JSON.stringify(data))!.climb).not.toBeNull();
  });

  it('drops a saved climb with a pause or an enemy its floor and stage cannot have', () => {
    // Kill line: the pause and stage two checks of stageSound in src/engine/game.ts.
    const s = step(hall(walls(), 1), { type: 'enterClimb', setup: setupOf(1, wallSlots, 'ana') });
    const withClimb = (state: GameState, change: (c: Record<string, any>) => void) => {
      const data = JSON.parse(saveGame(state));
      change(data.climb);
      return loadGame(JSON.stringify(data))!;
    };
    // A break on a floor with one stage, and a charge with no keeper.
    expect(withClimb(s, (c) => (c.pause = 'break')).climb).toBeNull();
    expect(withClimb(s, (c) => (c.pause = 'charge')).climb).toBeNull();
    // An enemy of the second stage in a climb still in its first.
    expect(withClimb(s, (c) => (c.enemies[0].stage = 2)).climb).toBeNull();
    // A charge pause with a living keeper, and a break in the second stage of a boss floor, are kept.
    add(testFloor(993, { enemies: [{ kind: 'tkeeper', count: 1 }] }), twoStage(994, second));
    const k = step(hall(walls(), 1, { highestFloor: 992 }), { type: 'enterClimb', setup: setupOf(993, wallSlots, 'ana') });
    expect(withClimb(k, (c) => (c.pause = 'charge')).climb).not.toBeNull();
    expect(withClimb(k, (c) => { c.pause = 'charge'; c.enemies[0].alive = false; }).climb).toBeNull();
    const b = step(step(hall(walls(), 1, { highestFloor: 993 }), { type: 'enterClimb', setup: setupOf(994, wallSlots, 'ana') }), { type: 'climbSkip' });
    expect(b.climb!.pause).toBe('break');
    expect(withClimb(b, () => {}).climb).not.toBeNull();
    // A forged break in the first stage of a boss floor is not kept, so fall back cannot be had for free.
    expect(withClimb(b, (c) => { c.stage = 1; c.stageStart = 0; for (const e of c.enemies) delete e.stage; }).climb).toBeNull();
  });

  it('keeps the whole numbers of a floor list and drops only what is not one', () => {
    // Kill line: floorList in loadGame in src/engine/game.ts.
    const data = JSON.parse(saveGame(hall(walls(), 1)));
    data.cleanPaid = [7, 'x', 9.5, 11];
    data.stagesKnown = [10, null, 15];
    const g = loadGame(JSON.stringify(data))!;
    expect(g.cleanPaid).toEqual([7, 11]);
    expect(g.stagesKnown).toEqual([10, 15]);
    expect(readSave(JSON.stringify(data)).ok).toBe(true);
    data.cleanPaid = 'all';
    expect(loadGame(JSON.stringify(data))!.cleanPaid).toEqual([]);
  });

  it('a save made before this build, with a climb under way on floor 5, loads and finishes as it would have', () => {
    // What this proves: a climb saved on floor 5 by an older build loads, plays on and ends with the same people
    // home and the same pay. It does not guard the numbers of the floor: the end state holds no health, and the
    // numbers have moved since the fixture was made. The bands in tests/balance.test.ts guard those.
    const text = readFileSync('tests/fixtures/old-save-floor5.json', 'utf8');
    const read = readSave(text);
    expect(read.ok).toBe(true);
    const game = loadGame(text)!;
    expect(game.climb).not.toBeNull();
    expect(game.climb!.stage).toBeUndefined();
    expect(game.climb!.pause).toBeUndefined();
    expect(game.stagesKnown).toEqual([]);
    expect(game.cleanPaid).toEqual([]);
    const end = play(game, [{ type: 'climbSkip' }, { type: 'climbConclude' }]);
    // The same end as the code before this build gave, once the tells and the new fields are set aside.
    const old = JSON.parse(readFileSync('tests/fixtures/old-save-floor5-end.json', 'utf8'));
    // The fields added for growth are set aside by the same list the recorded run uses.
    const now = JSON.parse(JSON.stringify(withoutNewFields(end)));
    delete now.stagesKnown;
    delete now.cleanPaid;
    for (const k of ['bonus', 'revealsSecond', 'reachedSecond', 'showsFloor', 'repeat']) delete now.lastResult.outcome[k];
    // This clear opens the stone run and the store, and the report says so: lines the older build did not have.
    expect(end.reports.at(-1)!.lines).toContainEqual({ kind: 'opens', what: 'run' });
    expect(end.reports.at(-1)!.lines).toContainEqual({ kind: 'opens', what: 'store' });
    for (const r of now.reports as { lines: { kind: string }[] }[]) r.lines = r.lines.filter((l) => l.kind !== 'opens');
    expect(now).toEqual(old);
    expect(end.lastResult!.outcome).toMatchObject({ bonus: 0, revealsSecond: false, reachedSecond: false, showsFloor: null, repeat: false });
  });

  it('three saves made before this build load and go on: a climb on floor 2, an unread card, floor 6 cleared', () => {
    // Kill line: the defaults of loadGame, climbFrom and the field table, for saves made before the floor system.
    const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`, 'utf8');
    for (const name of ['old-save-floor2-climb.json', 'old-save-card.json', 'old-save-floor6-cleared.json']) {
      const read = readSave(fixture(name));
      expect(read.ok, name).toBe(true);
    }
    // The climb finishes, and its card is read.
    const climbing = loadGame(fixture('old-save-floor2-climb.json'))!;
    expect(climbing.climb!.done).toBe(false);
    const ended = play(climbing, [{ type: 'climbSkip' }, { type: 'climbConclude' }]);
    expect(ended.climb).toBeNull();
    expect(ended.lastResult!.outcome.floor).toBe(2);
    expect(step(ended, { type: 'clearResult' }).lastResult).toBeNull();
    // The old card has none of the new fields. It still clears, and a reader with defaults sees nothing new.
    const card = loadGame(fixture('old-save-card.json'))!;
    const o = card.lastResult!.outcome;
    expect(o.bonus).toBeUndefined();
    expect([o.bonus ?? 0, o.revealsSecond ?? false, o.showsFloor ?? null, o.repeat ?? false]).toEqual([0, false, null, false]);
    expect(step(card, { type: 'clearResult' }).lastResult).toBeNull();
    // With floor 6 cleared, floor 7 is the next floor and can be entered.
    const six = loadGame(fixture('old-save-floor6-cleared.json'))!;
    expect(six.highestFloor).toBe(6);
    const party = six.roster.slice(0, 5).map((h) => h.id);
    const floor7 = floorByNumber(7)!;
    const slots = floor7.rule === 'narrow' ? [party[0], '', ...party.slice(1, 4)] : party;
    expect(climbRefusal(six, setupOf(7, slots, party[0]))).toBeNull();
    expect(climbRefusal(six, setupOf(8, slots, party[0]))).toBe('Nobody has cleared the floor below that one.');
  });

  it('an outcome with none of the four new fields applies as nothing new', () => {
    // Kill line: the ?? defaults on the outcome in applyClimb in src/engine/combat.ts.
    const s0 = hall(walls(), 1, { keystones: 0 });
    const out = concludeClimb(s0, finished(s0, 1, wallSlots, { cleared: true }));
    const bare = { ...out };
    delete bare.bonus;
    delete bare.revealsSecond;
    delete bare.showsFloor;
    delete bare.repeat;
    const after = applyClimb(s0, bare, ['Ana', 'Bo', 'Cy']);
    expect(after.keystones).toBe(10);
    expect(after.cleanPaid).toEqual([]);
    expect(after.stagesKnown).toEqual([]);
    expect(after.floorsKnown).toEqual([1]);
  });

  it('drops a saved climb with an enemy of a kind the data does not hold', () => {
    // Kill line: the ENEMIES check in climbFrom in src/engine/game.ts.
    const s = step(hall(walls(), 1), { type: 'enterClimb', setup: setupOf(1, wallSlots, 'ana') });
    const data = JSON.parse(saveGame(s));
    expect(loadGame(JSON.stringify(data))!.climb).not.toBeNull();
    data.climb.enemies[0].key = 'ghosts_1';
    expect(loadGame(JSON.stringify(data))!.climb).toBeNull();
    // A word that every object answers to is not a kind.
    data.climb.enemies[0].key = 'constructor_1';
    expect(loadGame(JSON.stringify(data))!.climb).toBeNull();
    data.climb.enemies[0].key = 7;
    expect(loadGame(JSON.stringify(data))!.climb).toBeNull();
  });

  it('keeps the three rules of a second clear as named constants', () => {
    // Kill line: the three REPEAT constants at the top of src/engine/combat.ts.
    expect([REPEAT_GRIT_SHARE, REPEAT_XP_ABOVE_LINE, REPEAT_GROWS_BONDS]).toEqual([0, 0, false]);
  });
});

// ----- the round limit a climb began with -----------------------------------------------

describe('the round limit of a climb is the one it began with', () => {
  it('keeps the limit in the climb, so a later change to the floor moves no climb under way', () => {
    // Kill line: roundLimit in endOfRound in src/engine/combat.ts.
    add(testFloor(970, { maxRounds: 6 }));
    const c = begin(970);
    expect(c.scratch.limit).toBe(6);
    expect(roundLimit(c)).toBe(6);
    // The floor is changed under the climb. The party was told six rounds, and six it stays.
    floorByNumber(970)!.maxRounds = 3;
    const end = steps(c, 6);
    expect(end.done).toBe(true);
    expect(end.round).toBe(6);
    expect(end.scratch.timedOut).toBe(1);
    expect(texts(end).filter((x) => x === limitWarn({ rounds: 6, escape: false }))).toHaveLength(1);
    expect(end.log.find((l) => l.text === limitWarn({ rounds: 6, escape: false }))!.round).toBe(4);
  });

  it('a climb saved before floors had limits of their own keeps the old thirty rounds, and hears no count', () => {
    // Kill line: OLD_ROUND_LIMIT in roundLimit in src/engine/combat.ts.
    add(testFloor(971, { maxRounds: 6 }));
    const old = begin(971);
    delete old.scratch.limit;
    expect(roundLimit(old)).toBe(OLD_ROUND_LIMIT);
    const on = steps(old, 12);
    expect(on.done).toBe(false);
    expect(on.round).toBe(12);
    expect(texts(on).some((x) => x.startsWith('Two rounds are left'))).toBe(false);
    const end = steps(on, OLD_ROUND_LIMIT - 12);
    expect(end.done).toBe(true);
    expect(end.round).toBe(OLD_ROUND_LIMIT);
    expect(end.scratch.timedOut).toBe(1);
  });

  it('the second stage brings its own limit', () => {
    // Kill line: limit in the reset of nextStage in src/engine/combat.ts.
    add(twoStage(972, { mission: 'subjugate', sentence: 'Clear the rest.', roundsTarget: null, enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 5 }, { maxRounds: 30 }));
    let c = begin(972);
    expect(roundLimit(c)).toBe(30);
    while (!c.pause && !c.done) c = stepClimb(c);
    expect(c.pause).toBe('break');
    expect(roundLimit(c)).toBe(5);
  });
});
