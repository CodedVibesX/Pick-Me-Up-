// The shared ground that growth stands on, before any part of growth does anything. Old saves load and get every
// new field, the salt holds still, the recorded games end as they did before, an open stone run holds the game,
// and the shared helpers do what they say.

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { castById } from '../src/data/cast';
import { FAVOUR_FILL, favourShare, softCost, withFavour } from '../src/engine/favour';
import { TRACK_PLACES, jobRefusal, loadGame, newGame, saveGame, step } from '../src/engine/game';
import { slotsAt } from '../src/engine/hallmarks';
import { blankHero, withHeroDefaults } from '../src/engine/hero';
import { passDay } from '../src/engine/island';
import { gainXp, growStats, xpToNext } from '../src/engine/leveling';
import { lot } from '../src/engine/lots';
import { BASE_RANK_CAP, daysToNextRank, gainProgress, rankCap, topRank, trackPlaces, trainingLevel, trainingTarget } from '../src/engine/progress';
import { seedRng } from '../src/engine/rng';
import type { Action, GameState, HeroState, RunState } from '../src/engine/types';
import { readSave } from '../src/ports/saves';
import { NEW_GAME_FIELDS, NEW_HERO_FIELDS } from './growthFields';
import { hall, makeHero, setupOf } from './helpers';
import { RECORD_GAMES, recordRun } from './recorded';

// The recorded run proves the shared ground alone changes nothing. Low Mood in the fight is a rule that changes
// fights on purpose, so in this file it stays asleep.
vi.mock('../src/engine/mood', async (importOriginal) => ({ ...(await importOriginal<typeof import('../src/engine/mood')>()), lowInFight: () => false }));
// Requests change mood on purpose too, so in this file nobody asks.
vi.mock('../src/engine/requests', async (importOriginal) => ({ ...(await importOriginal<typeof import('../src/engine/requests')>()), requestsOnDay: (state: GameState) => ({ state, lines: [] }) }));

vi.setConfig({ testTimeout: 120_000 });

// The recorded run was taken before hallmarks acted. While it plays, hallmarks are set aside as the growth fields are.
const hallmarksAside = vi.hoisted(() => ({ on: false }));
vi.mock('../src/engine/hallmarks', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/engine/hallmarks')>();
  return {
    ...real,
    hallmarksOf: (s: GameState, h: HeroState) => (hallmarksAside.on ? [] : real.hallmarksOf(s, h)),
    noStrain: (s: GameState, h: HeroState) => (hallmarksAside.on ? false : real.noStrain(s, h)),
    runEase: (s: GameState, ids: string[]) => (hallmarksAside.on ? 0 : real.runEase(s, ids)),
  };
});

const fixtures = readdirSync('tests/fixtures').filter((f) => /^old-save-.*\.json$/.test(f));
const text = (name: string) => readFileSync(path.join('tests/fixtures', name), 'utf8');

const HERO_DEFAULTS = { hallmarks: [], hallmarkOffer: null, favour: 0, giftsKnown: [], giftDay: 0, daysOut: 0, hurtUntil: 0, lastRise: [] };

describe('old saves and the new fields', () => {
  it('finds the old saves to check', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(5);
  });

  for (const name of fixtures) {
    it(`${name} loads, gets every new field with its starting value, and loads back the same`, () => {
      const raw = JSON.parse(text(name));
      // These saves were made before growth: none of its fields are in them.
      for (const k of NEW_GAME_FIELDS) expect(k in raw, k).toBe(false);
      const g = loadGame(text(name))!;
      expect(g).not.toBeNull();
      expect(readSave(text(name)).ok).toBe(true);
      expect(g).toMatchObject({ presses: 0, stones: { ember: 0, tide: 0, gale: 0 }, catalysts: 0, runDay: 0, run: null, request: null, lastRequestDay: 0, temperCard: null, mendDay: 0 });
      expect(g.salt).toBe(raw.rng.s | 0);
      for (const h of g.roster) {
        // Kill line: a field missing from blankHero or from withHeroDefaults in src/engine/hero.ts.
        for (const k of NEW_HERO_FIELDS) expect(k in h, `${h.id}.${k}`).toBe(true);
        expect(h).toMatchObject({ ...HERO_DEFAULTS, lastRise: h.lastRise });
        expect(h.lastRise).toEqual([]);
      }
      expect(loadGame(saveGame(g))).toEqual(g);
    });
  }

  it('a new game holds every new field with its starting value, and loads back the same', () => {
    const g = newGame(77);
    expect(g).toMatchObject({ salt: 77, presses: 0, stones: { ember: 0, tide: 0, gale: 0 }, catalysts: 0, runDay: 0, run: null, request: null, lastRequestDay: 0, temperCard: null, mendDay: 0 });
    expect(blankHero({ id: 'x', name: 'X', named: true, star: 3, role: 'front' })).toMatchObject(HERO_DEFAULTS);
    expect(loadGame(saveGame(g))).toEqual(g);
  });

  it('repairs a new field that holds something the rules cannot read, and a second load changes nothing', () => {
    const data = JSON.parse(saveGame(hall([makeHero('ana', 'front', 3)], 1)));
    Object.assign(data, { presses: -2, stones: { ember: 1.5, tide: 'x' }, catalysts: 'two', runDay: null, run: 5, request: [], lastRequestDay: 2.5, temperCard: { id: 7 }, mendDay: -1 });
    Object.assign(data.roster[0], { hallmarks: 'all', hallmarkOffer: [1], favour: -4, giftsKnown: {}, giftDay: 'x', daysOut: 2.4, hurtUntil: null, lastRise: ['a'] });
    data.buildings.training = 2.7;
    const g = loadGame(JSON.stringify(data))!;
    expect(g).toMatchObject({ presses: 0, stones: { ember: 0, tide: 0, gale: 0 }, catalysts: 0, runDay: 0, run: null, request: null, lastRequestDay: 0, temperCard: null, mendDay: 0 });
    expect(g.roster[0]).toMatchObject({ ...HERO_DEFAULTS, daysOut: 2 });
    expect(g.buildings.training).toBe(2);
    expect(readSave(JSON.stringify(data)).ok).toBe(true);
    expect(loadGame(saveGame(g))).toEqual(g);
  });

  it('keeps a sound run, request and tempering card, and drops one whose hero is gone', () => {
    const s = hall([makeHero('ana', 'front', 3), makeHero('bo', 'back', 3)], 1);
    const run: RunState = { day: 1, stone: 'tide', party: ['ana'], part: 1, hurt: [], stones: 1, grew: [{ id: 'ana', skillId: 'x' }], lines: ['out'], done: false };
    const sound: GameState = { ...s, run, request: { id: 'bo', kind: 'rest', since: 1, promised: false }, temperCard: { id: 'ana', from: 3, to: 4, rose: 1, offer: [], first: true, wardenAside: false } };
    expect(loadGame(saveGame(sound))).toEqual(sound);
    const gone: GameState = { ...sound, run: { ...run, party: ['cy'] }, request: { id: 'cy', kind: 'rest', since: 1, promised: false } };
    const g = loadGame(saveGame(gone))!;
    expect(g.run).toBeNull();
    expect(g.request).toBeNull();
    expect(g.temperCard).toEqual(sound.temperCard);
  });

  it('reads a star of 6 or 7 on a hero and on the wall as sound, and keeps the birth star and the pulls at 1 to 5', () => {
    const s = hall([{ ...makeHero('ana', 'front', 3), star: 7 }], 1);
    const dead = { id: 'bo', name: 'Bo', named: true, star: 6, birthStar: 3, cause: 'floor' as const, floor: 2, party: ['Bo'], order: 1 };
    expect(readSave(saveGame({ ...s, ossuary: [dead] })).ok).toBe(true);
    const bad = (change: (d: Record<string, any>) => void) => {
      const d = JSON.parse(saveGame(s));
      change(d);
      return readSave(JSON.stringify(d));
    };
    expect(bad((d) => (d.roster[0].star = 8))).toEqual({ ok: false, reason: 'damaged' });
    expect(bad((d) => (d.roster[0].birthStar = 6))).toEqual({ ok: false, reason: 'damaged' });
    expect(bad((d) => (d.lastSummon = [{ heroId: 'ana', name: 'Ana', star: 6, named: true }]))).toEqual({ ok: false, reason: 'damaged' });
  });
});

describe('the salt', () => {
  it('is the seed in a new game', () => {
    for (const seed of [0, 1, 42, -5, 2 ** 31 - 1]) expect(newGame(seed).salt).toBe(seed | 0);
  });

  it('is the same on every load of an old save, and the first action keeps it', () => {
    for (const name of fixtures) {
      const a = loadGame(text(name))!;
      const b = loadGame(text(name))!;
      expect(a.salt, name).toBe(b.salt);
      expect(loadGame(saveGame(a))!.salt, name).toBe(a.salt);
      // An action moves the dice, but never the salt.
      const moved = step(a, { type: 'setFlag', flag: 'x' });
      expect(loadGame(saveGame(moved))!.salt, name).toBe(a.salt);
    }
  });
});

describe('the recorded run', () => {
  it(`${RECORD_GAMES} careful games end exactly as they did before growth, once its fields are set aside`, () => {
    // Kill line: any change to how an old action plays, or to how often the game's dice are drawn.
    const before = JSON.parse(readFileSync('tests/fixtures/recorded-run.json', 'utf8')) as { games: number; marks: string[] };
    expect(before.games).toBe(RECORD_GAMES);
    hallmarksAside.on = true;
    try {
      expect(recordRun()).toEqual(before.marks);
    } finally {
      hallmarksAside.on = false;
    }
  });
});

describe('the banned word', () => {
  it('is in no file under src or tests', () => {
    // Built from two pieces so this file does not hold it.
    const word = new RegExp('engr' + 'av', 'i');
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(p);
        else if (word.test(entry.name) || word.test(readFileSync(p, 'utf8'))) found.push(p);
      }
    };
    walk('src');
    walk('tests');
    expect(found).toEqual([]);
  });
});

// ----- an open stone run holds the game ---------------------------------------------------------------

/** One action of every kind. A new kind of action must be added here, or this does not compile. */
const EVERY_ACTION: { [K in Action['type']]: Extract<Action, { type: K }> } = {
  begin: { type: 'begin' },
  pickTutorial: { type: 'pickTutorial', id: 'hesper' },
  pull: { type: 'pull', banner: 'standard', count: 1 },
  dailyPull: { type: 'dailyPull', today: '2031-01-01' },
  answerOffer: { type: 'answerOffer', accept: false },
  setClimber: { type: 'setClimber', id: 'bo', climber: true },
  setJob: { type: 'setJob', id: 'ana', job: 'rest' },
  restTheIdle: { type: 'restTheIdle' },
  returnTo: { type: 'returnTo', today: '2031-01-01' },
  readReports: { type: 'readReports' },
  bind: { type: 'bind', hostId: 'ana', donorIds: ['bo'] },
  upgradeDormitory: { type: 'upgradeDormitory' },
  enterClimb: { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') },
  climbRound: { type: 'climbRound' },
  climbSkip: { type: 'climbSkip' },
  climbConclude: { type: 'climbConclude' },
  clearResult: { type: 'clearResult' },
  firstTalk: { type: 'firstTalk', id: 'ana' },
  remember: { type: 'remember', id: 'ana', line: 'A line.' },
  setFlag: { type: 'setFlag', flag: 'a.flag' },
  temper: { type: 'temper', id: 'ana' },
  pickHallmark: { type: 'pickHallmark', id: 'ana', hallmark: 'x' },
  clearTemperCard: { type: 'clearTemperCard' },
  runStart: { type: 'runStart', ids: ['ana'] },
  runOn: { type: 'runOn' },
  runHome: { type: 'runHome' },
  giveGift: { type: 'giveGift', id: 'ana', thing: 'x' },
  answerRequest: { type: 'answerRequest', yes: true },
  upgradeBuilding: { type: 'upgradeBuilding', building: 'training' },
  buyRing: { type: 'buyRing' },
  makeCatalyst: { type: 'makeCatalyst', sure: false },
  mend: { type: 'mend', id: 'ana' },
};
const ALLOWED = new Set<Action['type']>(['runOn', 'runHome', 'readReports', 'remember', 'setFlag']);

describe('an open stone run', () => {
  const roster = [makeHero('ana', 'front', 3, { job: 'none' }), makeHero('bo', 'back', 3, { climber: false })];
  const open = (): GameState => ({
    ...hall(roster, 1, { highestFloor: 6, floorsKnown: [1, 2, 3, 4, 5, 6], lastSeenDate: '2030-01-01', lastDailyPull: '2030-01-01' }),
    reports: [{ day: 1, cause: 'away', lines: [{ kind: 'meal' }], complaint: null }],
    run: { day: 1, stone: 'ember', party: ['ana'], part: 1, hurt: [], stones: 1, grew: [], lines: [], done: false },
  });

  it('gives the same state back for every action outside the five', () => {
    for (const [type, action] of Object.entries(EVERY_ACTION) as [Action['type'], Action][]) {
      if (ALLOWED.has(type)) continue;
      const s = open();
      expect(step(s, action), type).toBe(s);
    }
  });

  it('would have let most of those actions change the game with no run open', () => {
    // So the test above holds the gate, and not only actions that do nothing here anyway.
    const changed = (['setJob', 'restTheIdle', 'returnTo', 'dailyPull', 'enterClimb', 'firstTalk', 'pull', 'setClimber', 'upgradeDormitory'] as const).filter((type) => {
      const s = { ...open(), run: null };
      return step(s, EVERY_ACTION[type]) !== s;
    });
    expect(changed).toEqual(['setJob', 'restTheIdle', 'returnTo', 'dailyPull', 'enterClimb', 'firstTalk', 'pull', 'setClimber', 'upgradeDormitory']);
  });

  it('still lets the reports be read, a line be remembered and a flag be set', () => {
    const s = open();
    expect(step(s, EVERY_ACTION.readReports).reports).toEqual([]);
    expect(step(s, EVERY_ACTION.remember).roster[0].memory).toContain('A line.');
    expect(step(s, EVERY_ACTION.setFlag).flags).toContain('a.flag');
  });
});

// ----- lots ---------------------------------------------------------------------------------------------

describe('lots', () => {
  it('gives the same number for the same salt, name and parts', () => {
    expect(lot(5, 'run', 3, 'a')).toBe(lot(5, 'run', 3, 'a'));
    const v = lot(123456, 'offer', 'hesper', 4);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });

  it('gives a different number for a different salt, name or part', () => {
    const base = lot(5, 'run', 3, 1);
    expect(lot(6, 'run', 3, 1)).not.toBe(base);
    expect(lot(5, 'gift', 3, 1)).not.toBe(base);
    expect(lot(5, 'run', 4, 1)).not.toBe(base);
    expect(lot(5, 'run', 3, 2)).not.toBe(base);
  });

  it('spreads 10,000 lots within 2 in 100 of even over ten bins', () => {
    const bins = new Array(10).fill(0);
    for (let i = 0; i < 10_000; i++) bins[Math.floor(lot(99, 'spread', i) * 10)] += 1;
    for (const b of bins) expect(Math.abs(b / 10_000 - 0.1)).toBeLessThanOrEqual(0.02);
    const salts = new Array(10).fill(0);
    for (let i = 0; i < 10_000; i++) salts[Math.floor(lot(i, 'spread', 1) * 10)] += 1;
    for (const b of salts) expect(Math.abs(b / 10_000 - 0.1)).toBeLessThanOrEqual(0.02);
  });

  it('never moves the game dice', () => {
    const s = newGame(3);
    lot(s.salt, 'x');
    expect(s.rng).toEqual(newGame(3).rng);
  });
});

// ----- favour ---------------------------------------------------------------------------------------

describe('favour', () => {
  const at = (bond: number, favour: number, morale = 60): HeroState => ({ ...makeHero('ana', 'front', 3), bond, favour, morale });

  it('fills the bond step by step: 3, then 5, then 8', () => {
    expect(FAVOUR_FILL).toEqual([3, 5, 8]);
    expect(withFavour(at(0, 0), 2)).toMatchObject({ bond: 0, favour: 2 });
    expect(withFavour(at(0, 2), 1)).toMatchObject({ bond: 1, favour: 0 });
    expect(withFavour(at(0, 0), 9)).toMatchObject({ bond: 2, favour: 1 });
    expect(withFavour(at(2, 7), 1)).toMatchObject({ bond: 3, favour: 0 });
  });

  it('stays at 0 from a bond of 3, never goes under 0, and never lowers the bond', () => {
    expect(withFavour(at(3, 0), 5)).toMatchObject({ bond: 3, favour: 0 });
    expect(withFavour(at(4, 0), 5)).toMatchObject({ bond: 4, favour: 0 });
    expect(withFavour(at(1, 2), -5)).toMatchObject({ bond: 1, favour: 0 });
  });

  it('shows how full the meter is', () => {
    expect(favourShare(at(0, 0))).toBe(0);
    expect(favourShare(at(1, 1))).toBeCloseTo(0.2);
    expect(favourShare(at(3, 0))).toBe(1);
  });

  it('takes mood softly: never from 20 or more to under 20, and never raises anyone', () => {
    expect(softCost(at(0, 0, 50), 5).morale).toBe(45);
    expect(softCost(at(0, 0, 23), 10).morale).toBe(20);
    expect(softCost(at(0, 0, 20), 10).morale).toBe(20);
    expect(softCost(at(0, 0, 12), 10).morale).toBe(12);
    expect(softCost(at(0, 0, 50), -10).morale).toBe(50);
  });
});

// ----- progress -----------------------------------------------------------------------------------

describe('the training ground and ranks', () => {
  it('gives today\'s numbers at level 1, and grows with the level', () => {
    const s = hall([], 1);
    expect([trainingLevel(s), rankCap(s), trackPlaces(s)]).toEqual([1, 5, TRACK_PLACES]);
    const up = { ...s, buildings: { ...s.buildings, training: 3 } };
    expect([trainingLevel(up), rankCap(up), trackPlaces(up)]).toEqual([3, 7, 5]);
    expect(trainingLevel({ ...s, buildings: { ...s.buildings, training: 99 } })).toBe(6);
    expect(trainingLevel({ ...s, buildings: {} })).toBe(1);
  });

  it('the track refuses by its places, which the training ground sets', () => {
    // Kill line: jobRefusal in src/engine/game.ts reading TRACK_PLACES in place of trackPlaces.
    const trainers = ['a', 'b', 'c', 'd'].map((id) => makeHero(id, 'front', 3, { job: id === 'd' ? 'none' : 'training' }));
    const s = hall(trainers, 1, { highestFloor: 2 });
    expect(jobRefusal(s, 'd', 'training')).toBe('The track has 3 places and all are taken.');
    expect(jobRefusal({ ...s, buildings: { ...s.buildings, training: 2 } }, 'd', 'training')).toBeNull();
  });

  it('gives a skill in the fight the cap as its top rank, with or without a number, and one the fight does not use 1', () => {
    expect(topRank('kit_dark_shot', 5)).toBe(5);
    expect(topRank('kit_dark_shot', 9)).toBe(9);
    expect(topRank('joss_lifeline', 9)).toBe(9);
    expect(topRank('wenna_taste_the_drip', 9)).toBe(1);
    expect(BASE_RANK_CAP).toBe(5);
  });

  it('pays progress as a day at the track does, with no dice', () => {
    const kit = makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 1 } });
    expect(trainingTarget(kit, 5)).toBe('kit_dark_shot');
    const one = gainProgress(kit, 1, 5);
    expect(one).toEqual({ hero: { ...kit, skillProgress: { kit_dark_shot: 1 } }, skillId: 'kit_dark_shot' });
    const two = gainProgress(one.hero, 1, 5);
    expect(two.rank).toBe(2);
    expect(two.hero.skillRanks.kit_dark_shot).toBe(2);
    expect(two.hero.skillProgress.kit_dark_shot).toBe(0);
    expect(daysToNextRank(2)).toBe(4);
    const top = { ...kit, skillRanks: { kit_dark_shot: 4 }, skillProgress: { kit_dark_shot: 7 } };
    expect(gainProgress(top, 1, 5)).toMatchObject({ rank: 5, hero: { skillProgress: { kit_dark_shot: 0 } } });
    expect(gainProgress(makeHero('nobody', 'front', 3), 1, 5)).toMatchObject({ skillId: null });
  });
});

// ----- the day turn -------------------------------------------------------------------------------------

describe('the day turn and the new hero fields', () => {
  it('counts day turns in a row out, and sets the count back after a day at home', () => {
    const s = hall([makeHero('ana', 'front', 3, { climbed: true, daysOut: 2 }), makeHero('bo', 'back', 3)], 1);
    const one = passDay(s, 'away', s);
    expect(one.roster.map((h) => h.daysOut)).toEqual([3, 0]);
    expect(passDay(one, 'away', one).roster.map((h) => h.daysOut)).toEqual([0, 0]);
  });

  it('mends a hurt only on the day it is over, and says so only then', () => {
    const s = hall([makeHero('ana', 'front', 3, { hurt: true, hurtUntil: 3, job: 'rest' })], 1);
    expect(s.day).toBe(1);
    const two = passDay(s, 'away', s);
    expect(two.roster[0]).toMatchObject({ hurt: true, hurtUntil: 3, morale: 70 });
    expect(two.reports.at(-1)!.lines.some((l) => l.kind === 'mended')).toBe(false);
    const three = passDay(two, 'away', two);
    expect(three.roster[0]).toMatchObject({ hurt: false, hurtUntil: 0 });
    expect(three.reports.at(-1)!.lines).toContainEqual({ kind: 'mended', ids: ['ana'] });
  });
});

// ----- levels --------------------------------------------------------------------------------------------

describe('growth by level', () => {
  it('a lean moves one number up and one down, and draws the dice four times either way', () => {
    const zero = { strength: 0, intelligence: 0, stamina: 0, agility: 0 };
    const [plain, r1] = growStats(zero, 'front', seedRng(4));
    const [leaned, r2] = growStats(zero, 'front', seedRng(4), { up: 'agility', down: 'stamina' });
    expect(r2).toEqual(r1);
    expect(leaned.strength).toBe(plain.strength);
    expect(leaned.intelligence).toBe(plain.intelligence);
    let ups = 0;
    let downs = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const [a] = growStats(zero, 'front', seedRng(seed));
      const [b] = growStats(zero, 'front', seedRng(seed), { up: 'agility', down: 'stamina' });
      ups += b.agility - a.agility;
      downs += b.stamina - a.stamina;
    }
    expect(ups).toBeGreaterThan(0);
    expect(downs).toBeLessThan(0);
  });

  it('keeps what the last level added, and keeps it as it was when no level is gained', () => {
    const hero = makeHero('ana', 'front', 3);
    const [both, , gained] = gainXp(hero, xpToNext(1, 3) + xpToNext(2, 3), seedRng(5));
    expect(gained).toBe(2);
    // The same two levels one at a time: the second level's growth is what lastRise holds.
    const [first, r1] = gainXp(hero, xpToNext(1, 3), seedRng(5));
    const [second] = gainXp(first, xpToNext(2, 3), r1);
    expect(second.stats).toEqual(both.stats);
    const d = (k: keyof HeroState['stats']) => second.stats[k] - first.stats[k];
    expect(both.lastRise).toEqual([d('strength'), d('agility'), d('intelligence'), d('stamina')]);
    expect(gainXp(both, 1, seedRng(5))[0].lastRise).toEqual(both.lastRise);
    expect(hero.lastRise).toEqual([]);
  });
});

// ----- the stubs ------------------------------------------------------------------------------------------

describe('the parts of growth that are not built yet', () => {
  it('give hallmark slots by star and nothing else', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(slotsAt)).toEqual([0, 0, 0, 1, 2, 3, 4]);
  });

  it('change nothing a hero repair would not', () => {
    const h = makeHero('ana', 'front', 3);
    expect(withHeroDefaults(h)).toEqual(h);
    expect(castById('hesper')).toBeTruthy();
  });

  it('do nothing for any new action with no run open', () => {
    const s = hall([makeHero('ana', 'front', 3)], 1, { highestFloor: 10 });
    // Each of these is built now and has its own tests. With nothing to act on, each gives the same game back.
    for (const type of ['temper', 'pickHallmark', 'clearTemperCard', 'runOn', 'runHome', 'giveGift', 'answerRequest'] as const) {
      expect(step(s, EVERY_ACTION[type]), type).toBe(s);
    }
  });
});
