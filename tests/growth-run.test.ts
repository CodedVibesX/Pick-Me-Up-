// The stone run: who may go, the chances, the draws, what a hurt does, what a run pays and when, and that an
// open run holds the rest of the game. Every draw is a lot, so a test picks the salt that gives the case it needs.

import { describe, expect, it } from 'vitest';
import { dashLines } from '../scripts/guard.mjs';
import { climbRefusal, loadGame, saveGame, step } from '../src/engine/game';
import { passDay } from '../src/engine/island';
import { lot } from '../src/engine/lots';
import {
  RUN,
  RUN_FLOOR,
  RUN_LINES,
  hurtChance,
  repairRun,
  runAct,
  runChances,
  runLine,
  runOnDay,
  runRefusal,
  secondChance,
  stoneOfDay,
} from '../src/engine/stoneRun';
import type { Action, GameState, HeroState, RunState } from '../src/engine/types';
import { away, hall, makeHero, play, setupOf } from './helpers';

const DAY = 4;

/** Ana, Bo and Cy at level 5, a trainee, a spare hand and a cook, with floor 5 cleared: the line is 5. */
function base(extra: Partial<GameState> = {}, heroes: Partial<Record<string, Partial<HeroState>>> = {}): GameState {
  const roster = [
    makeHero('ana', 'front', 3, { level: 5, job: 'rest' }),
    makeHero('bo', 'back', 3, { level: 5 }),
    makeHero('cy', 'medic', 3, { level: 5 }),
    makeHero('tia', 'back', 3, { level: 5, climber: false, job: 'training' }),
    makeHero('cook', 'back', 3, { level: 5, job: 'cook' }),
    { ...makeHero('spare-0001', 'front', 1, { level: 5 }), named: false },
  ].map((h) => ({ ...h, ...(heroes[h.id] ?? {}) }));
  return hall(roster, 1, { highestFloor: 5, floorsKnown: [1, 2, 3, 4, 5], day: DAY, ...extra });
}

const startAct = (...ids: string[]): Action => ({ type: 'runStart', ids });
const ON: Action = { type: 'runOn' };
const HOME: Action = { type: 'runHome' };
const hero = (s: GameState, id: string) => s.roster.find((h) => h.id === id)!;

/** Draws of one day: going out for each place, keeping going for each place, and the second stone, all out of 100. */
function draws(salt: number, day = DAY) {
  return {
    out: [0, 1, 2].map((p) => lot(salt, 'run', day, 1, p) * 100),
    on: [0, 1, 2].map((p) => lot(salt, 'run', day, 2, p) * 100),
    second: lot(salt, 'run2', day) * 100,
  };
}

/** The first salt whose draws pass the test. */
function saltWhere(test: (d: ReturnType<typeof draws>) => boolean, day = DAY): number {
  for (let salt = 1; salt < 500_000; salt++) if (test(draws(salt, day))) return salt;
  throw new Error('No salt gives that case.');
}

// ----- who may go ---------------------------------------------------------------------------------------

describe('starting a run', () => {
  it('opens once floor 5 is cleared', () => {
    expect(RUN_FLOOR).toBe(5);
    const shut = base({ highestFloor: 4 });
    expect(step(shut, startAct('ana'))).toBe(shut);
    expect(runRefusal(shut, ['ana'])).toBe('shut');
    expect(step(base(), startAct('ana')).run).not.toBeNull();
  });

  it('refuses outside the Hall, on a day already run, and while a climb, a card, a tempering card or a run is open', () => {
    const cases: [string, GameState][] = [
      ['title', base({ phase: 'title' })],
      ['spent', base({ runDay: DAY })],
      ['climb', base({ climb: {} as GameState['climb'] })],
      ['card', base({ lastResult: {} as GameState['lastResult'] })],
      ['temper card', base({ temperCard: { id: 'ana', from: 3, to: 4, rose: 1, offer: [], first: true, wardenAside: false } })],
      ['run', base({ run: { day: DAY, stone: 'tide', party: ['bo'], part: 1, hurt: [], stones: 1, grew: [], lines: [], done: false } })],
    ];
    for (const [name, s] of cases) expect(step(s, startAct('ana')), name).toBe(s);
    expect(runRefusal(cases[0][1], ['ana'])).toBe('shut');
    expect(runRefusal(cases[1][1], ['ana'])).toBe('spent');
    for (const [, s] of cases.slice(2)) expect(runRefusal(s, ['ana'])).toBe('busy');
  });

  it('takes one to three different people who live here', () => {
    const s = base();
    for (const ids of [[], ['ana', 'bo', 'cy', 'tia'], ['ana', 'ana'], ['nobody']]) expect(step(s, startAct(...ids)), ids.join()).toBe(s);
    expect(runRefusal(s, [])).toBe('party');
    expect(runRefusal(s, ['ana', 'ana'])).toBe('party');
    expect(runRefusal(s, ['nobody'])).toBe('unfit');
    for (const ids of [['ana'], ['ana', 'bo'], ['ana', 'bo', 'cy']]) expect(step(s, startAct(...ids)).run?.party, ids.join()).toEqual(ids);
  });

  it('takes nobody who is hurt, refusing, sheared, the cook or a spare hand, and takes a trainee', () => {
    const unfit: [string, GameState][] = [
      ['hurt', base({}, { ana: { hurt: true } })],
      ['worn down', base({}, { ana: { refusing: [{ why: 'low' }] } })],
      ['grieving', base({}, { ana: { refusing: [{ why: 'grief', over: 'Bo' }] } })],
      ['sheared', base({}, { ana: { fracture: 5 } })],
    ];
    for (const [name, s] of unfit) {
      expect(step(s, startAct('ana', 'bo')), name).toBe(s);
      expect(runRefusal(s, ['ana', 'bo']), name).toBe('unfit');
    }
    const s = base();
    expect(step(s, startAct('cook'))).toBe(s);
    expect(step(s, startAct('spare-0001'))).toBe(s);
    expect(step(s, startAct('tia')).run?.party).toEqual(['tia']);
  });

  it('allows one run an island day, and another once the day has turned', () => {
    let s = play(base(), [startAct('ana'), HOME, HOME]);
    expect(s.run).toBeNull();
    expect(s.runDay).toBe(DAY);
    const again = step(s, startAct('bo'));
    expect(again).toBe(s);
    s = away(s, 1);
    expect(s.day).toBe(DAY + 1);
    expect(step(s, startAct('bo')).run).toMatchObject({ day: DAY + 1, party: ['bo'] });
  });
});

// ----- the stone and the chances -----------------------------------------------------------------------------

describe('the stone of the day and the chances', () => {
  it('follows the island day: ember, tide, gale in turn', () => {
    expect([3, 4, 5, 6, 7, 8].map(stoneOfDay)).toEqual(['ember', 'tide', 'gale', 'ember', 'tide', 'gale']);
    expect(step(base(), startAct('ana')).run!.stone).toBe('tide');
    expect(step(base({ day: 6 }), startAct('ana')).run!.stone).toBe('ember');
  });

  it('measures against the level line of the highest cleared floor', () => {
    expect(runLine(base())).toBe(5);
    expect(runLine(base({ highestFloor: 6 }))).toBe(6);
    expect(runLine(base({ highestFloor: 20 }))).toBe(17);
  });

  it('gives hand counted chances for a few parties, held between 2 and 60', () => {
    const s = base({}, { ana: { level: 8 }, bo: { level: 1 } });
    // At the line, a party of two: 5 going out, 30 keeping going.
    expect(runChances(s, ['cy', 'tia']).heroes).toEqual([{ id: 'cy', out: 5, on: 30 }, { id: 'tia', out: 5, on: 30 }]);
    // Three above the line in a party of three: 5 minus 9 minus 4 is under 2, so 2. Keeping going: 30 minus 9 minus 4 is 17.
    // Four under the line in a party of three: 5 plus 12 minus 4 is 13, and 30 plus 12 minus 4 is 38.
    // At the line in a party of three: 5 minus 4 is 1, so 2; and 30 minus 4 is 26.
    expect(runChances(s, ['ana', 'bo', 'cy']).heroes).toEqual([{ id: 'ana', out: 2, on: 17 }, { id: 'bo', out: 13, on: 38 }, { id: 'cy', out: 2, on: 26 }]);
    // Four under the line alone: 5 plus 12 plus 6 is 23, and 30 plus 12 plus 6 is 48.
    expect(runChances(s, ['bo']).heroes).toEqual([{ id: 'bo', out: 23, on: 48 }]);
    // Level 1 alone at floor 20, line 17: 5 plus 48 plus 6 is 59; 30 plus 48 plus 6 is over 60, so 60.
    const deep = base({ highestFloor: 20 }, { bo: { level: 1 } });
    expect(runChances(deep, ['bo']).heroes).toEqual([{ id: 'bo', out: 59, on: 60 }]);
    expect(hurtChance(deep, hero(deep, 'bo'), ['bo'], 2)).toBe(RUN.hurtMax);
  });

  it('gives the second stone chance from the best one standing, held between 20 and 80', () => {
    const s = base({}, { ana: { level: 8 }, bo: { level: 1 } });
    expect(runChances(s, ['cy']).second).toBe(50);
    expect(runChances(s, ['bo', 'ana']).second).toBe(62);
    expect(secondChance(s, [hero(s, 'bo')])).toBe(34);
    // Level 1 against the line of floor 20, 17: 50 minus 64 is under 20, so 20.
    expect(secondChance(base({ highestFloor: 20 }), [hero(s, 'bo')])).toBe(20);
    expect(secondChance(s, [{ ...hero(s, 'ana'), level: 30 }])).toBe(80);
    expect(secondChance(s, [])).toBe(0);
  });
});

// ----- the draws ---------------------------------------------------------------------------------------------

describe('a run, with the lots chosen', () => {
  it('nobody hurt: one stone in hand, and the choice waits', () => {
    const salt = saltWhere((d) => d.out[0] >= 5 && d.out[1] >= 5);
    const s = step(base({ salt }), startAct('ana', 'bo'));
    expect(s.run).toMatchObject({ day: DAY, stone: 'tide', party: ['ana', 'bo'], part: 1, hurt: [], stones: 1, done: false });
    expect(s.run!.lines).toEqual(['Ana and Bo go out.', 'They have a tide stone.']);
    expect([hero(s, 'ana').hurt, hero(s, 'bo').hurt]).toEqual([false, false]);
    // Not paid until the run is done.
    expect(s.stones).toEqual({ ember: 0, tide: 0, gale: 0 });
  });

  it('one hurt: carried home at once, out until two days on, and the rest have the stone', () => {
    const salt = saltWhere((d) => d.out[0] < 5 && d.out[1] >= 5);
    const s = step(base({ salt }), startAct('ana', 'bo'));
    expect(s.run).toMatchObject({ hurt: ['ana'], stones: 1, done: false });
    expect(s.run!.lines).toEqual(['Ana and Bo go out.', 'Ana is hurt and is carried home.', 'Bo has a tide stone.']);
    expect(hero(s, 'ana')).toMatchObject({ hurt: true, hurtUntil: DAY + 2 });
    expect(hero(s, 'bo')).toMatchObject({ hurt: false, hurtUntil: 0 });
  });

  it('all hurt going out: the run is done with nothing in hand', () => {
    const salt = saltWhere((d) => d.out[0] < 5 && d.out[1] < 5);
    const s = step(base({ salt }), startAct('ana', 'bo'));
    expect(s.run).toMatchObject({ hurt: ['ana', 'bo'], stones: 0, grew: [], done: true });
    expect(s.run!.lines.at(-1)).toBe(RUN_LINES.noneLeft.many);
    expect(s.stones).toEqual({ ember: 0, tide: 0, gale: 0 });
    // There is no choice to make: keeping going does nothing, coming home closes the card.
    expect(step(s, ON)).toBe(s);
    expect(step(s, HOME).run).toBeNull();
  });

  it('a second stone found: two stones paid at once, and the card waits', () => {
    const salt = saltWhere((d) => d.out[0] >= 5 && d.out[1] >= 5 && d.on[0] >= 30 && d.on[1] >= 30 && d.second < 50);
    const s = play(base({ salt }), [startAct('ana', 'bo'), ON]);
    expect(s.run).toMatchObject({ part: 2, hurt: [], stones: 2, done: true });
    expect(s.run!.lines.slice(2)).toEqual(['They keep going.', 'They find a second one.', 'They come home.']);
    expect(s.stones.tide).toBe(2);
    const closed = step(s, HOME);
    expect(closed.run).toBeNull();
    expect(closed.stones.tide).toBe(2);
  });

  it('no second stone: one stone paid', () => {
    const salt = saltWhere((d) => d.out[0] >= 5 && d.out[1] >= 5 && d.on[0] >= 30 && d.on[1] >= 30 && d.second >= 50);
    const s = play(base({ salt }), [startAct('ana', 'bo'), ON]);
    expect(s.run).toMatchObject({ part: 2, stones: 1, done: true });
    expect(s.run!.lines.slice(2)).toEqual(['They keep going.', 'They find nothing more.', 'They come home.']);
    expect(s.stones.tide).toBe(1);
  });

  it('keeping going hurts each at the larger chance, and a draw under the chance finds nothing if nobody is left', () => {
    const salt = saltWhere((d) => d.out[0] >= 5 && d.out[1] >= 5 && d.on[0] < 30 && d.on[1] < 30 && d.second < 50);
    const s = play(base({ salt }), [startAct('ana', 'bo'), ON]);
    expect(s.run).toMatchObject({ part: 2, hurt: ['ana', 'bo'], stones: 1, done: true });
    expect(s.run!.lines.slice(2)).toEqual(['They keep going.', 'Ana is hurt and is carried home.', 'Bo is hurt and is carried home.', RUN_LINES.keptOne.many]);
    expect(s.stones.tide).toBe(1);
    expect(hero(s, 'bo')).toMatchObject({ hurt: true, hurtUntil: DAY + 2 });
  });

  it('only the ones still standing keep going, and the second stone chance is the one shown at the choice', () => {
    // Ana is hurt going out. Bo, at level 1, keeps going alone: the stone chance is from Bo alone, 34.
    const salt = saltWhere((d) => d.out[0] < 5 && d.out[1] >= 23 && d.on[1] >= 48 && d.second >= 34 && d.second < 50);
    let s = step(base({ salt }, { bo: { level: 1 } }), startAct('ana', 'bo'));
    expect(s.run!.hurt).toEqual(['ana']);
    s = step(s, ON);
    expect(s.run!.lines.slice(3)).toEqual(['Bo keeps going.', 'Bo finds nothing more.', 'Bo comes home.']);
    expect(s.run!.stones).toBe(1);
  });

  it('coming home at the choice ends the run with the stone paid', () => {
    const salt = saltWhere((d) => d.out[0] >= 5);
    const s = play(base({ salt }), [startAct('ana', 'bo'), HOME]);
    expect(s.run).toMatchObject({ part: 1, stones: 1, done: true });
    expect(s.run!.lines.at(-1)).toBe('They come home.');
    expect(s.stones.tide).toBe(1);
    // A second press closes the card and pays nothing more.
    expect(step(s, HOME)).toMatchObject({ run: null, stones: { ember: 0, tide: 1, gale: 0 } });
  });

  it('a hero alone is named in every line', () => {
    const salt = saltWhere((d) => d.out[0] >= 23 && d.on[0] >= 48);
    const s = play(base({ salt }, { bo: { level: 1 } }), [startAct('bo')]);
    expect(s.run!.lines).toEqual(['Bo goes out.', 'Bo has a tide stone.']);
    const home = step(s, HOME);
    expect(home.run!.lines.at(-1)).toBe('Bo comes home.');
  });

  it('keeping going and coming home do nothing with no run, and keeping going does nothing once it is done', () => {
    const s = base();
    expect(step(s, ON)).toBe(s);
    expect(step(s, HOME)).toBe(s);
    const salt = saltWhere((d) => d.out[0] >= 5);
    const done = play(base({ salt }), [startAct('ana'), HOME]);
    expect(step(done, ON)).toBe(done);
  });
});

// ----- what it pays ------------------------------------------------------------------------------------------

describe('what a run gives', () => {
  it('gives each one standing one point of skill progress, and lists who grew and a rank reached', () => {
    const salt = saltWhere((d) => d.out[0] >= 23 && d.out[1] >= 5);
    const skills = { skillRanks: { hesper_warm_broth: 1 }, skillProgress: { hesper_warm_broth: 1 } };
    const s0 = base({ salt }, {});
    const withHesper: GameState = { ...s0, roster: [...s0.roster, makeHero('hesper', 'medic', 3, { level: 5, ...skills })] };
    const s = step(withHesper, startAct('hesper', 'ana'));
    // Hesper needs 2 points to reach rank 2 and had 1. Ana is no one in the cast and has nothing to train.
    expect(s.run!.grew).toEqual([{ id: 'hesper', skillId: 'hesper_warm_broth', rank: 2 }]);
    expect(hero(s, 'hesper').skillRanks.hesper_warm_broth).toBe(2);
    expect(s.run!.lines).toContain('Hesper learns something on the way.');
    expect(s.run!.lines.filter((l) => l.includes('learns'))).toHaveLength(1);
  });

  it('gives progress without a rank when the rank is not reached', () => {
    const salt = saltWhere((d) => d.out[0] >= 5);
    const s0 = base({ salt });
    const g: GameState = { ...s0, roster: [...s0.roster, makeHero('hesper', 'medic', 3, { level: 5, skillRanks: { hesper_warm_broth: 1 } })] };
    const s = step(g, startAct('hesper'));
    expect(s.run!.grew).toEqual([{ id: 'hesper', skillId: 'hesper_warm_broth' }]);
    expect(hero(s, 'hesper').skillProgress.hesper_warm_broth).toBe(1);
  });

  it('gives no Grit, no Keystones, no mood and no deaths, and never touches the dice', () => {
    const salt = saltWhere((d) => d.out[0] < 5 && d.out[1] >= 5 && d.on[1] < 30);
    const s0 = base({ salt });
    const s = play(s0, [startAct('ana', 'bo'), ON, HOME]);
    expect([s.grit, s.keystones]).toEqual([s0.grit, s0.keystones]);
    expect(s.rng).toEqual(s0.rng);
    expect(s.ossuary).toEqual([]);
    expect(s.roster.map((h) => h.morale)).toEqual(s0.roster.map((h) => h.morale));
    expect(s.roster).toHaveLength(s0.roster.length);
  });

  it('counts everyone who went as having climbed: no rest and no training at the next day turn', () => {
    const salt = saltWhere((d) => d.out[0] >= 5 && d.out[1] >= 5);
    const s0 = base({ salt, lastSeenDate: '2030-01-01' }, { ana: { morale: 50 } });
    const g: GameState = { ...s0, roster: [...s0.roster, makeHero('hesper', 'medic', 3, { level: 5, morale: 50, climber: false, job: 'training', skillRanks: { hesper_warm_broth: 1 } })] };
    const ran = play(g, [startAct('ana', 'hesper'), HOME, HOME]);
    expect(hero(ran, 'ana').climbed).toBe(true);
    expect(hero(ran, 'hesper').climbed).toBe(true);
    const progress = hero(ran, 'hesper').skillProgress.hesper_warm_broth;
    const next = away(ran, 1);
    // Ana rests and Hesper trains, but neither did today: the run took the day.
    expect(hero(next, 'ana').morale).toBe(50);
    expect(hero(next, 'hesper').skillProgress.hesper_warm_broth).toBe(progress);
    expect(hero(next, 'ana').daysOut).toBe(1);
    const report = next.reports.at(-1)!;
    expect(report.lines.some((l) => l.kind === 'rested' && l.ids.includes('ana'))).toBe(false);
    // A hero who stayed home rests as always.
    const stayed = away(play(g, []), 1);
    expect(hero(stayed, 'ana').morale).toBe(58);
  });
});

// ----- a hurt ------------------------------------------------------------------------------------------------

describe('a hurt from a run', () => {
  it('lasts two day turns: still hurt after one, fit after the second', () => {
    const salt = saltWhere((d) => d.out[0] < 5 && d.out[1] >= 5);
    let s = play(base({ salt, lastSeenDate: '2030-01-01' }), [startAct('ana', 'bo'), HOME, HOME]);
    s = away(s, 1);
    expect(hero(s, 'ana')).toMatchObject({ hurt: true, hurtUntil: DAY + 2 });
    expect(climbRefusal(s, setupOf(1, ['ana'], 'ana'))).toContain('hurt');
    expect(runRefusal(s, ['ana'])).toBe('unfit');
    expect(s.reports.at(-1)!.lines.some((l) => l.kind === 'mended')).toBe(false);
    s = away(s, 1);
    expect(hero(s, 'ana')).toMatchObject({ hurt: false, hurtUntil: 0 });
    expect(climbRefusal(s, setupOf(1, ['ana'], 'ana'))).toBeNull();
    expect(s.reports.at(-1)!.lines).toContainEqual({ kind: 'mended', ids: ['ana'] });
  });

  it('gives no rest and no training on the day between', () => {
    const salt = saltWhere((d) => d.out[0] < 5);
    let s = play(base({ salt, lastSeenDate: '2030-01-01' }, { ana: { morale: 50 } }), [startAct('ana'), HOME]);
    s = away(s, 2);
    expect(hero(s, 'ana').morale).toBe(50);
    s = away(s, 1);
    expect(hero(s, 'ana').morale).toBe(58);
  });

  it('leaves a strain at the track to mend at the next day turn, as before', () => {
    let s = base({ lastSeenDate: '2030-01-01' }, { bo: { hurt: true } });
    s = away(s, 1);
    expect(hero(s, 'bo')).toMatchObject({ hurt: false, hurtUntil: 0 });
  });
});

// ----- saves and lots ------------------------------------------------------------------------------------------

describe('a run in the save', () => {
  it('pays the stones when the run is done, so closing the page on the card loses nothing', () => {
    const salt = saltWhere((d) => d.out[0] >= 5 && d.out[1] >= 5 && d.second < 50 && d.on[0] >= 30 && d.on[1] >= 30);
    const done = play(base({ salt }), [startAct('ana', 'bo'), ON]);
    const loaded = loadGame(saveGame(done))!;
    expect(loaded).toEqual(done);
    expect(loaded.stones.tide).toBe(2);
    expect(step(loaded, HOME).stones.tide).toBe(2);
  });

  it('closing the page at the choice and loading again gives the same run and the same result', () => {
    const salt = saltWhere((d) => d.out[0] >= 5 && d.out[1] >= 5);
    const atChoice = step(base({ salt }), startAct('ana', 'bo'));
    const loaded = loadGame(saveGame(atChoice))!;
    expect(loaded).toEqual(atChoice);
    expect(step(loaded, ON)).toEqual(step(atChoice, ON));
    expect(step(loaded, HOME)).toEqual(step(atChoice, HOME));
    // A second load changes nothing.
    expect(loadGame(saveGame(loaded))).toEqual(loaded);
  });

  it('the same save gives the same run', () => {
    for (const salt of [3, 77, 1234]) {
      const s = base({ salt });
      expect(play(s, [startAct('ana', 'bo', 'cy'), ON])).toEqual(play(s, [startAct('ana', 'bo', 'cy'), ON]));
    }
  });

  it('a different party in the same places gets the same draws', () => {
    const salt = saltWhere((d) => d.out[0] < 5 && d.out[1] >= 5);
    const a = step(base({ salt }), startAct('ana', 'bo'));
    const b = step(base({ salt }), startAct('cy', 'tia'));
    expect(a.run!.hurt).toEqual(['ana']);
    expect(b.run!.hurt).toEqual(['cy']);
  });

  it('draws by the day: the same party on another day draws again', () => {
    // Ana alone at the line: 5 plus 6 is 11.
    let salt = 1;
    while (!(draws(salt, DAY).out[0] < 11 && draws(salt, DAY + 1).out[0] >= 11)) salt++;
    expect(step(base({ salt }), startAct('ana')).run!.hurt).toEqual(['ana']);
    expect(step(base({ salt, day: DAY + 1 }), startAct('ana')).run!.hurt).toEqual([]);
  });

  it('does not move the shared dice through a whole run', () => {
    for (const salt of [1, 2, 3, 4, 5]) {
      const s = base({ salt });
      expect(play(s, [startAct('ana', 'bo'), ON, HOME]).rng).toEqual(s.rng);
      expect(play(s, [startAct('ana'), HOME, HOME]).rng).toEqual(s.rng);
    }
  });

  it('drops a run that is not sound or holds someone who is gone, and keeps a sound one', () => {
    const run: RunState = { day: DAY, stone: 'tide', party: ['ana', 'bo'], part: 1, hurt: ['bo'], stones: 1, grew: [], lines: ['x'], done: false };
    const s = base({ run });
    expect(repairRun(s)).toBe(s);
    for (const bad of [
      { ...run, party: ['ana', 'gone'] },
      { ...run, party: ['ana', 'ana'], hurt: [] },
      { ...run, hurt: ['cy'] },
      { ...run, party: [] },
      { ...run, stone: 'mud' },
      { ...run, part: 3 },
      { ...run, stones: -1 },
      { ...run, done: 'no' },
    ]) {
      const g = loadGame(saveGame({ ...s, run: bad as RunState }))!;
      expect(g.run, JSON.stringify(bad)).toBeNull();
      expect(loadGame(saveGame(g))).toEqual(g);
    }
  });
});

// ----- an open run holds the game -----------------------------------------------------------------------------

describe('while a run is open', () => {
  it('no climb, no day turn, no job change and no binding', () => {
    const salt = saltWhere((d) => d.out[0] >= 5);
    const s = step(base({ salt, lastSeenDate: '2030-01-01' }), startAct('ana'));
    expect(s.run).not.toBeNull();
    for (const a of [
      { type: 'enterClimb', setup: setupOf(1, ['bo'], 'bo') },
      { type: 'returnTo', today: '2030-01-02' },
      { type: 'setJob', id: 'bo', job: 'rest' },
      { type: 'bind', hostId: 'bo', donorIds: ['cy'] },
      { type: 'runStart', ids: ['bo'] },
    ] as Action[]) {
      expect(step(s, a), a.type).toBe(s);
    }
    // Once the card is closed the game goes on.
    const closed = play(s, [HOME, HOME]);
    expect(step(closed, { type: 'setJob', id: 'bo', job: 'rest' })).not.toBe(closed);
  });
});

// ----- the report line ----------------------------------------------------------------------------------------

describe('the door opening', () => {
  it('says so once, on the clear that takes the highest floor to 5', () => {
    const four = base({ highestFloor: 4 });
    const five = base({ highestFloor: 5 });
    expect(runOnDay(five, four, 'clear').lines).toEqual([{ kind: 'opens', what: 'run' }]);
    expect(runOnDay(base({ highestFloor: 6 }), five, 'clear').lines).toEqual([]);
    expect(runOnDay(five, four, 'away').lines).toEqual([]);
    expect(runOnDay(four, base({ highestFloor: 3 }), 'clear').lines).toEqual([]);
    // Through the day turn itself.
    const turned = passDay(five, 'clear', four);
    expect(turned.reports.at(-1)!.lines.filter((l) => l.kind === 'opens' && l.what === 'run')).toEqual([{ kind: 'opens', what: 'run' }]);
    const later = passDay(base({ highestFloor: 6 }), 'clear', five);
    expect(later.reports.at(-1)!.lines.filter((l) => l.kind === 'opens')).toEqual([]);
  });
});

// ----- the words ------------------------------------------------------------------------------------------------

describe('the log lines', () => {
  const all = JSON.stringify(RUN_LINES).match(/"[^"]*"/g)!.map((x) => x.slice(1, -1)).filter((x) => x.includes(' '));

  it('have no dash and no place word', () => {
    expect(all.length).toBeGreaterThan(10);
    for (const line of all) {
      expect(dashLines(line, 'message'), line).toEqual([]);
      expect(line, line).not.toMatch(/\b(deeper|down|cave|seam|tunnel|shore|below)\b/i);
    }
  });

  it('are all reached by runAct, which knows no other action', () => {
    const s = base();
    expect(runAct(s, { type: 'readReports' })).toBe(s);
  });
});
