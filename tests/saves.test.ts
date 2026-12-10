// The save port and its pure helpers, with a storage of our own that can be made to fail.
// Each test of a rule names the code it guards on a line that starts with "Kill line:".

import { describe, expect, it } from 'vitest';
import { newGame, saveGame, step } from '../src/engine/game';
import type { GameState } from '../src/engine/types';
import {
  BACKUPS_NAME,
  MAX_SAVE,
  PLAYING_NAME,
  SLOT_KEYS,
  cleanSave,
  createStore,
  damagedField,
  markOf,
  memoryStorage,
  readSave,
  slotFrom,
  slotInfo,
  slotWriter,
  summaryFacts,
  type KeyStore,
} from '../src/ports/saves';
import { dashLines } from '../scripts/guard.mjs';
import { SAVES, dateWords } from '../src/ui/content';
import { giant, hall, play, setupOf } from './helpers';

/** A storage that can be told to fail at reading, writing or removing. */
class FakeStorage implements KeyStore {
  map = new Map<string, string>();
  failGet = false;
  failSet = false;
  failRemove = false;
  writes: string[] = [];
  getItem(key: string): string | null {
    if (this.failGet) throw new Error('read refused');
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    if (this.failSet) throw new Error('quota');
    this.writes.push(key);
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    if (this.failRemove) throw new Error('remove refused');
    this.map.delete(key);
  }
}

const settled = (): GameState => play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }, { type: 'answerOffer', accept: false }]);

/** The save text of a settled game with one change made to its JSON. */
function changed(change: (data: Record<string, unknown>) => void): string {
  const data = JSON.parse(saveGame(settled())) as Record<string, unknown>;
  change(data);
  return JSON.stringify(data);
}

const reason = (text: string) => {
  const r = readSave(text);
  return r.ok ? 'ok' : r.reason;
};

describe('the keys', () => {
  it('keeps Game 1 on the key every old save already uses', () => {
    // Kill line: SLOT_KEYS in src/ports/saves.ts.
    expect(SLOT_KEYS).toEqual({ 1: 'everyone-holds.autosave', 2: 'everyone-holds.game2', 3: 'everyone-holds.game3' });
    expect(PLAYING_NAME).toBe('everyone-holds.playing');
    expect(BACKUPS_NAME).toBe('everyone-holds.backups');
  });
});

describe('the pointer', () => {
  it('reads 1, 2 or 3, and anything else as 1', () => {
    // Kill line: slotFrom in src/ports/saves.ts.
    expect(slotFrom('1')).toBe(1);
    expect(slotFrom('2')).toBe(2);
    expect(slotFrom('3')).toBe(3);
    for (const bad of [null, undefined, '', '0', '4', ' 2', '2.0', 'two', '{}']) expect(slotFrom(bad)).toBe(1);
  });

  it('is read from storage, and a storage that fails reads as 1', () => {
    const fake = new FakeStorage();
    const store = createStore(fake);
    expect(store.playing()).toBe(1);
    expect(store.setPlaying(3)).toBe(true);
    expect(fake.map.get(PLAYING_NAME)).toBe('3');
    expect(store.playing()).toBe(3);
    fake.map.set(PLAYING_NAME, '9');
    expect(store.playing()).toBe(1);
    fake.map.set(PLAYING_NAME, '2');
    fake.failGet = true;
    // Kill line: the failed read in playing() in src/ports/saves.ts.
    expect(store.playing()).toBe(1);
  });
});

describe('reading a save', () => {
  const good = saveGame(settled());

  it('reads a whole save back to the same game', () => {
    const r = readSave(good);
    expect(r.ok).toBe(true);
    if (r.ok) expect(saveGame(r.game)).toBe(good);
  });

  it('removes a byte order mark, space at the ends and every raw line break first', () => {
    // Kill line: cleanSave in src/ports/saves.ts.
    expect(reason('\uFEFF' + good)).toBe('ok');
    expect(reason('  \n' + good + '\n\n ')).toBe('ok');
    const wrapped = good.match(/.{1,76}/g)!.join('\r\n');
    expect(wrapped.split('\r\n').length).toBeGreaterThan(10);
    const r = readSave(wrapped);
    expect(r.ok).toBe(true);
    if (r.ok) expect(saveGame(r.game)).toBe(good);
    expect(reason(good.match(/.{1,76}/g)!.join('\n'))).toBe('ok');
    expect(cleanSave('\uFEFF a\nb\r\nc ')).toBe('abc');
  });

  it('says empty for nothing', () => {
    // Kill line: the empty check in readSave.
    expect(reason('')).toBe('empty');
    expect(reason('  \n\r\n ')).toBe('empty');
    expect(reason('\uFEFF')).toBe('empty');
  });

  it('says too large for more than a browser would keep, before it reads it', () => {
    // Kill line: the MAX_SAVE check in readSave.
    expect(MAX_SAVE).toBe(8 * 1024 * 1024);
    const big = '{"version":1,"pad":"' + 'x'.repeat(MAX_SAVE) + '"}';
    expect(reason(big)).toBe('too large');
    expect(reason('x'.repeat(MAX_SAVE + 1))).toBe('too large');
  });

  it('reads a game many times the size of any game today', () => {
    // A cast of 200 with long memories makes a large save. Whatever the browser could keep must open again.
    // Kill line: a MAX_SAVE under one megabyte in src/ports/saves.ts.
    const g = settled();
    const large = saveGame({ ...g, flags: [...g.flags, 'pad.' + 'x'.repeat(1024 * 1024)] });
    expect(large.length).toBeGreaterThan(1024 * 1024);
    expect(readSave(large).ok).toBe(true);
  });

  it('says cut short for a save that lost its last character', () => {
    // Kill line: the cut short test on the start of the text in readSave.
    expect(reason(good.slice(0, -1))).toBe('cut short');
    expect(reason(good.slice(0, good.length / 2))).toBe('cut short');
    expect(reason('{ "version" : 1, "roster": [')).toBe('cut short');
  });

  it('says not a save for text that is not JSON, or JSON that is not a save', () => {
    // Kill line: the not a save branches in readSave.
    for (const text of ['hello', 'Dear diary', '{nope', '[1, 2', '42', '"text"', 'null', 'true', '[]', '[{"version":1}]', '{}', '{"a":1}', '{"version":1}', '{"version":0,"roster":[],"rng":{"s":1}}', '{"version":"1","roster":[],"rng":{"s":1}}']) {
      expect(reason(text), text).toBe('not a save');
    }
    expect(reason(changed((d) => (d.roster = 'everyone')))).toBe('not a save');
    expect(reason(changed((d) => delete d.rng))).toBe('not a save');
  });

  it('says newer for a save from a later build', () => {
    // Kill line: the version above 1 check in readSave.
    expect(reason(changed((d) => (d.version = 2)))).toBe('newer');
    expect(reason('{"version":3}')).toBe('newer');
  });
});

describe('the field table', () => {
  const damage: [string, (d: Record<string, unknown>) => void][] = [
    ['phase', (d) => (d.phase = 'lobby')],
    ['grit', (d) => (d.grit = -1)],
    ['grit', (d) => (d.grit = '100')],
    ['keystones', (d) => (d.keystones = null)],
    ['pity', (d) => delete d.pity],
    ['tier', (d) => (d.tier = 'one')],
    ['fillerCount', (d) => (d.fillerCount = -3)],
    ['highestFloor', (d) => (d.highestFloor = {})],
    ['dormLevel', (d) => (d.dormLevel = [])],
    ['buildings', (d) => (d.buildings = [])],
    ['buildings', (d) => (d.buildings = null)],
    ['pairBonds', (d) => (d.pairBonds = 'none')],
    ['ossuary', (d) => (d.ossuary = {})],
    ['ossuary', (d) => (d.ossuary = [null])],
    ['ossuary', (d) => (d.ossuary = [{ id: 'x', name: 'X', star: 1 }])],
    ['everOwned', (d) => (d.everOwned = null)],
    ['everOwned', (d) => (d.everOwned = [1, 2])],
    ['flags', (d) => (d.flags = 'a,b')],
    ['floorsKnown', (d) => (d.floorsKnown = 3)],
    ['lastSummon', (d) => (d.lastSummon = {})],
    ['lastSummon', (d) => (d.lastSummon = [{ name: 'X' }])],
    ['lastDailyPull', (d) => (d.lastDailyPull = 5)],
    ['tutorialHero', (d) => (d.tutorialHero = { id: 'tobin' })],
    ['rng.s', (d) => (d.rng = { s: 'seven' })],
    ['rng.s', (d) => (d.rng = { t: 1 })],
    ['roster.0.name', (d) => ((d.roster as Record<string, unknown>[])[0].name = 7)],
    ['roster.0.star', (d) => ((d.roster as Record<string, unknown>[])[0].star = 0)],
    ['roster.0.star', (d) => ((d.roster as Record<string, unknown>[])[0].star = 8)],
    ['roster.0.star', (d) => ((d.roster as Record<string, unknown>[])[0].star = 2.5)],
    ['roster.0.birthStar', (d) => ((d.roster as Record<string, unknown>[])[0].birthStar = 'three')],
    ['roster.0.named', (d) => ((d.roster as Record<string, unknown>[])[0].named = 'yes')],
    ['roster.0.climber', (d) => ((d.roster as Record<string, unknown>[])[0].climber = 1)],
    ['roster.0.level', (d) => ((d.roster as Record<string, unknown>[])[0].level = null)],
    ['roster.0.stats', (d) => ((d.roster as Record<string, unknown>[])[0].stats = null)],
    ['roster.0.stats.agility', (d) => ((d.roster as Record<string, unknown>[])[0].stats = { strength: 1, intelligence: 1, stamina: 1 })],
    ['roster.0.memory', (d) => ((d.roster as Record<string, unknown>[])[0].memory = 'all of it')],
  ];

  for (const [field, change] of damage) {
    it(`refuses a save whose ${field} a screen could not draw from`, () => {
      // Kill line: the matching row of damagedField in src/ports/saves.ts.
      const text = changed(change);
      expect(reason(text)).toBe('damaged');
    });
  }

  it('names the field it refuses, and checks the fields loadGame repairs as well', () => {
    const g = settled() as unknown as Record<string, unknown>;
    expect(damagedField(g)).toBeNull();
    expect(damagedField({ ...g, phase: 'lobby' })).toBe('phase');
    expect(damagedField({ ...g, day: -1 })).toBe('day');
    expect(damagedField({ ...g, meal: 'yes' })).toBe('meal');
    expect(damagedField({ ...g, lastSeenDate: 20261209 })).toBe('lastSeenDate');
    expect(damagedField({ ...g, reports: {} })).toBe('reports');
    expect(damagedField({ ...g, climb: 'up' })).toBe('climb');
    expect(damagedField({ ...g, lastResult: [] })).toBe('lastResult');
    expect(damagedField({ ...g, rng: null })).toBe('rng');
    // The entries of the lists the screens read are checked too, not only that they are lists.
    // Kill line: the three every() rows for everOwned, flags and floorsKnown in damagedField in src/ports/saves.ts.
    expect(damagedField({ ...g, everOwned: [7] })).toBe('everOwned');
    expect(damagedField({ ...g, flags: [7] })).toBe('flags');
    expect(damagedField({ ...g, floorsKnown: ['one'] })).toBe('floorsKnown');
    expect(damagedField({ ...g, roster: [null] })).toBe('roster.0.not an object');
    expect(damagedField({ ...g, roster: [{ ...(g.roster as object[])[0], id: 3 }] })).toBe('roster.0.id');
    // loadGame itself refuses a role it does not know, so only the table can be asked about it.
    expect(damagedField({ ...g, roster: [{ ...(g.roster as object[])[0], role: 'wizard' }] })).toBe('roster.0.role');
    expect(reason(changed((d) => ((d.roster as Record<string, unknown>[])[0].role = 'wizard')))).toBe('not a save');
    expect(damagedField(null)).toBe('game');
  });

  it('accepts the real shapes a game takes', () => {
    // Kill line: any row of damagedField that is stricter than the engine.
    const roster = [giant('ana', 'front'), giant('bo', 'back')];
    const base = hall(roster, 3);
    const climbing = step(base, { type: 'enterClimb', setup: setupOf(1, ['ana', 'bo'], 'ana') });
    expect(climbing.climb).not.toBeNull();
    const card = play(climbing, [{ type: 'climbSkip' }, { type: 'climbConclude' }]);
    expect(card.lastResult).not.toBeNull();
    const daily = step(step(settled(), { type: 'returnTo', today: '2026-12-09' }), { type: 'dailyPull', today: '2026-12-09' });
    expect(daily.lastDailyPull).toBe('2026-12-09');
    const accepted = play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }, { type: 'answerOffer', accept: true }]);
    expect(accepted.ossuary).toHaveLength(1);
    for (const g of [newGame(1), settled(), climbing, card, daily, accepted, play(newGame(7), [{ type: 'begin' }])]) {
      const r = readSave(saveGame(g));
      expect(r.ok, JSON.stringify(r.ok ? '' : r.reason)).toBe(true);
    }
  });

  it('accepts a save in the shape of the first build, and loadGame fills what it lacks', () => {
    // Kill line: a row of damagedField that refuses a field loadGame fills for an old save.
    const old = JSON.parse(saveGame(settled())) as Record<string, unknown>;
    for (const key of ['day', 'lastSeenDate', 'meal', 'reports']) delete old[key];
    for (const h of old.roster as Record<string, unknown>[]) for (const key of ['inherited', 'skillProgress', 'hurt', 'climbed', 'refusing', 'push']) delete h[key];
    const r = readSave(JSON.stringify(old));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.game.day).toBe(1);
      expect(r.game.meal).toBe(false);
      expect(r.game.reports).toEqual([]);
    }
  });
});

describe('the floor lists in the field table', () => {
  it('names stagesKnown and cleanPaid when either is not a list of whole numbers', () => {
    // Kill line: the FLOOR_LISTS row of damagedField in src/ports/saves.ts.
    const g = settled() as unknown as Record<string, unknown>;
    expect(damagedField(g)).toBeNull();
    for (const key of ['stagesKnown', 'cleanPaid']) {
      expect(damagedField({ ...g, [key]: null })).toBe(key);
      expect(damagedField({ ...g, [key]: 10 })).toBe(key);
      expect(damagedField({ ...g, [key]: [10, 'fifteen'] })).toBe(key);
      expect(damagedField({ ...g, [key]: [10.5] })).toBe(key);
      expect(damagedField({ ...g, [key]: [10, 15] })).toBeNull();
    }
  });

  it('reads a save from before the floor system, and loadGame gives both lists their start', () => {
    // Kill line: the two defaults for stagesKnown and cleanPaid in loadGame in src/engine/game.ts.
    const old = JSON.parse(saveGame(settled())) as Record<string, unknown>;
    delete old.stagesKnown;
    delete old.cleanPaid;
    const r = readSave(JSON.stringify(old));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.game.stagesKnown).toEqual([]);
      expect(r.game.cleanPaid).toEqual([]);
    }
  });

  it('repairs either list when a save holds something else, and keeps a sound one', () => {
    // Kill line: the check for whole numbers in floorList in loadGame in src/engine/game.ts.
    // Anything that is not a list loads as an empty list. A list keeps its whole numbers and drops the rest,
    // so one bad entry never lets a paid bonus pay again.
    for (const [bad, left] of [[[1, 'two'], [1]], [[1.5], []], [[3, null, 4], [3, 4]]] as [unknown, number[]][]) {
      const r = readSave(changed((d) => {
        d.stagesKnown = bad;
        d.cleanPaid = bad;
      }));
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.game.stagesKnown).toEqual(left);
        expect(r.game.cleanPaid).toEqual(left);
      }
    }
    for (const bad of [null, 'ten', 7, {}]) {
      const r = readSave(changed((d) => {
        d.stagesKnown = bad;
        d.cleanPaid = bad;
      }));
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.game.stagesKnown).toEqual([]);
        expect(r.game.cleanPaid).toEqual([]);
      }
    }
    const kept = readSave(changed((d) => {
      d.stagesKnown = [10];
      d.cleanPaid = [7, 9];
    }));
    expect(kept.ok && kept.game.stagesKnown).toEqual([10]);
    expect(kept.ok && kept.game.cleanPaid).toEqual([7, 9]);
  });

  it('a new game starts both lists empty', () => {
    expect(newGame(1).stagesKnown).toEqual([]);
    expect(newGame(1).cleanPaid).toEqual([]);
  });
});

describe('the summary', () => {
  it('gives the day, the floor, the people, the named and the first hero', () => {
    // Kill line: summaryFacts in src/ports/saves.ts.
    const g = { ...settled(), day: 7, highestFloor: 6 };
    const f = summaryFacts(g);
    expect(f).toEqual({ day: 7, floor: 6, people: g.roster.length, named: g.roster.filter((h) => h.named).length, first: 'Tobin Rudd' });
    expect(f.people).toBeGreaterThan(f.named);
    expect(SAVES.summary({ day: 7, floor: 6, people: 16, named: 9, first: 'Tobin Rudd' })).toBe('Day 7. Floor 6 cleared. 16 on the island, 9 of them named. Started with Tobin Rudd.');
  });

  it('says no floor cleared yet, and leaves out a first hero that is not known', () => {
    // Kill line: the floor and first branches of SAVES.summary in src/ui/content.ts.
    expect(SAVES.summary({ day: 1, floor: 0, people: 11, named: 9, first: 'Tobin Rudd' })).toBe('Day 1. No floor cleared yet. 11 on the island, 9 of them named. Started with Tobin Rudd.');
    expect(summaryFacts({ ...settled(), tutorialHero: 'nobody-known' }).first).toBeNull();
    expect(summaryFacts({ ...settled(), tutorialHero: null }).first).toBeNull();
    expect(SAVES.summary({ day: 2, floor: 1, people: 3, named: 1, first: null })).toBe('Day 2. Floor 1 cleared. 3 on the island, 1 of them named.');
  });
});

describe('dates and backup lines', () => {
  it('says a date as words, never as digits with dashes', () => {
    // Kill line: dateWords in src/ui/content.ts.
    expect(dateWords('2026-12-09')).toBe('9 December');
    expect(dateWords('2027-01-01')).toBe('1 January');
    expect(dateWords('2026-13-01')).toBe('an unknown date');
    expect(dateWords('yesterday')).toBe('an unknown date');
    expect(SAVES.backupLine('2026-12-09', 7)).toBe('Backup last taken on 9 December, at day 7.');
    expect(SAVES.footer(1, null)).toBe('Game 1, no backup yet');
    expect(SAVES.footer(2, 3)).toBe('Game 2, backup from day 3');
  });
});

describe('the mark', () => {
  it('is the same for the same text and differs when one character does', () => {
    // Kill line: markOf in src/ports/saves.ts.
    const text = saveGame(settled());
    expect(markOf(text)).toBe(markOf(String(text)));
    expect(markOf(text)).not.toBe(markOf(text.replace('"grit":', '"grat":')));
    expect(markOf('ab')).not.toBe(markOf('ba'));
    expect(markOf(text).startsWith(text.length + '.')).toBe(true);
  });
});

describe('the backup notes', () => {
  it('keeps a note for each slot, and drops one on its own', () => {
    // Kill line: setNote and dropNote in src/ports/saves.ts.
    const fake = new FakeStorage();
    const store = createStore(fake);
    expect(store.notes()).toEqual({});
    expect(store.setNote(1, { date: '2026-12-09', day: 7, mark: '3.abc' })).toBe(true);
    expect(store.setNote(2, { date: '2026-12-08', day: 2, mark: '4.def' })).toBe(true);
    expect(store.notes()).toEqual({ 1: { date: '2026-12-09', day: 7, mark: '3.abc' }, 2: { date: '2026-12-08', day: 2, mark: '4.def' } });
    expect(JSON.parse(fake.map.get(BACKUPS_NAME)!)).toEqual(store.notes());
    expect(store.dropNote(1)).toBe(true);
    expect(store.notes()).toEqual({ 2: { date: '2026-12-08', day: 2, mark: '4.def' } });
    expect(store.dropNote(3)).toBe(true);
  });

  it('reads damaged notes as none, and leaves out an entry that is not a note', () => {
    // Kill line: noteFrom and the parse in notes() in src/ports/saves.ts.
    const fake = new FakeStorage();
    const store = createStore(fake);
    fake.map.set(BACKUPS_NAME, '{not json');
    expect(store.notes()).toEqual({});
    fake.map.set(BACKUPS_NAME, '[1,2]');
    expect(store.notes()).toEqual({});
    fake.map.set(BACKUPS_NAME, JSON.stringify({ 1: { date: '2026-12-09', day: 'seven', mark: 'x' }, 2: 'note', 3: { date: '2026-12-01', day: 1, mark: '9.f' }, 4: { date: '2026-12-01', day: 1, mark: '9.f' } }));
    expect(store.notes()).toEqual({ 3: { date: '2026-12-01', day: 1, mark: '9.f' } });
    fake.failGet = true;
    expect(store.notes()).toEqual({});
  });

  it('says when a note could not be kept', () => {
    const fake = new FakeStorage();
    const store = createStore(fake);
    store.setNote(1, { date: '2026-12-09', day: 7, mark: '3.abc' });
    fake.failSet = true;
    // Kill line: the result of set() passed back by setNote and dropNote.
    expect(store.setNote(2, { date: '2026-12-09', day: 1, mark: '1.a' })).toBe(false);
    expect(store.dropNote(1)).toBe(false);
  });
});

describe('the store', () => {
  it('writes each slot under its own key, and says when a write failed', () => {
    const fake = new FakeStorage();
    const store = createStore(fake);
    expect(store.kept).toBe(true);
    expect(store.write(2, 'two')).toBe(true);
    expect(fake.map.get('everyone-holds.game2')).toBe('two');
    expect(store.text(2)).toBe('two');
    expect(store.text(3)).toBeNull();
    fake.failSet = true;
    // Kill line: the catch in set() in src/ports/saves.ts that returns false.
    expect(store.write(2, 'other')).toBe(false);
    expect(store.text(2)).toBe('two');
    fake.failSet = false;
    expect(store.erase(2)).toBe(true);
    expect(store.text(2)).toBeNull();
    fake.map.set(SLOT_KEYS[2], 'back');
    fake.failRemove = true;
    expect(store.erase(2)).toBe(false);
    expect(store.text(2)).toBe('back');
  });

  it('reads a storage that throws as nothing there, and never throws itself', () => {
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[1], 'one');
    fake.failGet = true;
    const store = createStore(fake);
    // Kill line: the catch in get() in src/ports/saves.ts.
    expect(store.peek(1)).toEqual({ ok: false });
    expect(store.text(1)).toBeNull();
  });

  it('keeps games in memory for this page when there is no storage at all', () => {
    // Kill line: memoryStorage and kept in createStore.
    const store = createStore(null);
    expect(store.kept).toBe(false);
    expect(store.write(1, 'one')).toBe(true);
    expect(store.text(1)).toBe('one');
    expect(store.setPlaying(2)).toBe(true);
    expect(store.playing()).toBe(2);
    expect(store.erase(1)).toBe(true);
    expect(store.text(1)).toBeNull();
    const mem = memoryStorage();
    mem.setItem('a', 'b');
    expect(mem.getItem('a')).toBe('b');
    expect(mem.getItem('c')).toBeNull();
  });
});

describe('look before write', () => {
  it('writes when the slot still holds what this page last read or wrote', () => {
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[2], 'start');
    const w = slotWriter(createStore(fake), 2, 'start');
    expect(w.write('next')).toBe('ok');
    expect(fake.map.get(SLOT_KEYS[2])).toBe('next');
    expect(w.known()).toBe('next');
    expect(w.write('after')).toBe('ok');
    expect(w.changedElsewhere()).toBe(false);
  });

  it('does not write when someone else has changed the slot', () => {
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[1], 'start');
    const w = slotWriter(createStore(fake), 1, 'start');
    fake.map.set(SLOT_KEYS[1], 'from another tab');
    expect(w.changedElsewhere()).toBe(true);
    // Kill line: the 'changed' return in slotWriter in src/ports/saves.ts.
    expect(w.write('mine')).toBe('changed');
    expect(fake.map.get(SLOT_KEYS[1])).toBe('from another tab');
  });

  it('writes the game back when the slot was emptied, so a browser that lost its storage cannot cost the game', () => {
    // Kill line: the now.text !== null part of the check in slotWriter in src/ports/saves.ts, in write and in changedElsewhere.
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[1], 'start');
    const w = slotWriter(createStore(fake), 1, 'start');
    fake.map.delete(SLOT_KEYS[1]);
    expect(w.changedElsewhere()).toBe(false);
    expect(w.write('mine')).toBe('ok');
    expect(fake.map.get(SLOT_KEYS[1])).toBe('mine');
    // After that, a change by someone else is still a change.
    fake.map.set(SLOT_KEYS[1], 'from another tab');
    expect(w.write('mine again')).toBe('changed');
  });

  it('writes when the slot already holds the very text it is about to write', () => {
    // Kill line: the now.text !== text part of the check in slotWriter.
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[1], 'same');
    const w = slotWriter(createStore(fake), 1, 'old');
    expect(w.write('same')).toBe('ok');
    expect(w.known()).toBe('same');
  });

  it('writes into a slot that was empty when the page opened', () => {
    const fake = new FakeStorage();
    const w = slotWriter(createStore(fake), 3, null);
    expect(w.write('first')).toBe('ok');
    expect(fake.map.get(SLOT_KEYS[3])).toBe('first');
  });

  it('goes on and tries the write when the read throws', () => {
    // Kill line: the now.ok part of the check in slotWriter.
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[1], 'something else');
    const w = slotWriter(createStore(fake), 1, 'start');
    fake.failGet = true;
    expect(w.write('mine')).toBe('ok');
    expect(fake.map.get(SLOT_KEYS[1])).toBe('mine');
  });

  it('reports a failed write, keeps what it knew, and tries again next time', () => {
    // Kill line: the 'failed' return in slotWriter.
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[1], 'start');
    const w = slotWriter(createStore(fake), 1, 'start');
    fake.failSet = true;
    expect(w.write('one')).toBe('failed');
    expect(w.known()).toBe('start');
    fake.failSet = false;
    expect(w.write('two')).toBe('ok');
    expect(fake.map.get(SLOT_KEYS[1])).toBe('two');
  });

  it('writes only to the slot it was made for, whatever the pointer says', () => {
    // Kill line: SLOT_KEYS[slot] in slotWriter and write().
    const fake = new FakeStorage();
    const store = createStore(fake);
    const w = slotWriter(store, 2, null);
    store.setPlaying(3);
    w.write('two');
    expect(fake.writes.filter((k) => k !== PLAYING_NAME)).toEqual([SLOT_KEYS[2]]);
  });
});

describe('the slot as a card sees it', () => {
  it('reads the slot being played from the live game, never from storage', () => {
    // Kill line: the live branch of slotInfo in src/ports/saves.ts.
    const fake = new FakeStorage();
    const store = createStore(fake);
    const live = settled();
    fake.map.set(SLOT_KEYS[1], saveGame({ ...live, grit: 1 }));
    const info = slotInfo(store, 1, live);
    expect(info.kind).toBe('game');
    if (info.kind === 'game') expect(info.text).toBe(saveGame(live));
  });

  it('counts a game that has not reached the Hall as empty, in memory and in storage', () => {
    // Kill line: the phase checks in slotInfo.
    const fake = new FakeStorage();
    const store = createStore(fake);
    expect(slotInfo(store, 1, newGame(1)).kind).toBe('empty');
    fake.map.set(SLOT_KEYS[2], saveGame(play(newGame(1), [{ type: 'begin' }])));
    expect(slotInfo(store, 2).kind).toBe('empty');
    expect(slotInfo(store, 3).kind).toBe('empty');
    fake.map.set(SLOT_KEYS[3], '   ');
    expect(slotInfo(store, 3).kind).toBe('empty');
  });

  it('keeps the raw text of a slot that cannot be read', () => {
    // Kill line: the unreadable branch of slotInfo.
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[2], '{"version":1,"rost');
    expect(slotInfo(createStore(fake), 2)).toEqual({ kind: 'unreadable', text: '{"version":1,"rost' });
    fake.map.set(SLOT_KEYS[2], saveGame(settled()));
    expect(slotInfo(createStore(fake), 2).kind).toBe('game');
  });

  it('never throws, even when the live game cannot be written out', () => {
    // Kill line: the catch in slotInfo.
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[1], 'raw');
    const bad = { ...settled() } as GameState & { loop?: unknown };
    bad.loop = bad;
    expect(slotInfo(createStore(fake), 1, bad)).toEqual({ kind: 'unreadable', text: 'raw' });
  });
});

describe('the dash rule on every sentence of Saves', () => {
  /** Every string in SAVES, with every function called on sample values. */
  function sentences(value: unknown): string[] {
    if (typeof value === 'string') return [value];
    if (typeof value === 'function') {
      const fn = value as (...args: unknown[]) => unknown;
      const samples = [[1], [2, 7], [3, null], [{ day: 7, floor: 6, people: 16, named: 9, first: 'Tobin Rudd' }], [{ day: 1, floor: 0, people: 1, named: 1, first: null }], ['2026-12-09', 7]];
      return samples.flatMap((args) => {
        try {
          return sentences(fn(...args));
        } catch {
          return [];
        }
      });
    }
    if (value && typeof value === 'object') return Object.values(value).flatMap(sentences);
    return [];
  }

  it('the guard rule this test uses does catch a hyphen between words', () => {
    // Kill line: WORD_HYPHEN in scripts/guard.mjs. Without this, an empty result below would prove nothing.
    expect(dashLines(['back', 'up'].join('-'), 'message')).toEqual([1]);
    expect(sentences({ a: 'one', b: () => ['two', 'three'].join('-') })).toEqual(['one', 'two-three', 'two-three', 'two-three', 'two-three', 'two-three', 'two-three']);
  });

  it('no sentence of Saves has a hyphen between words, an em dash or an en dash', () => {
    // Kill line: every string and every string a function returns in SAVES in src/ui/content.ts.
    const all = sentences(SAVES);
    expect(all.length).toBeGreaterThan(60);
    for (const s of all) expect(dashLines(s, 'message'), s).toEqual([]);
  });
});

describe('a backup with words around it', () => {
  const good = saveGame(settled());

  it('reads the save inside a greeting or a name', () => {
    // Kill line: saveInside in readSave in src/ports/saves.ts.
    for (const text of ['Here is my game:\n' + good, good + '\nSent from my phone', 'Hi ' + good + ' bye', 'note {x} ' + good]) {
      const r = readSave(text);
      expect(r.ok, text.slice(0, 20)).toBe(true);
      if (r.ok) expect(saveGame(r.game)).toBe(good);
    }
  });

  it('still says cut short for a save cut short, with or without words before it', () => {
    expect(reason(good.slice(0, -1))).toBe('cut short');
    expect(reason('Here it is: ' + good.slice(0, -1))).toBe('cut short');
    expect(reason('Dear diary {not a save}')).toBe('not a save');
  });
});

describe('a slot whose key cannot be read', () => {
  it('reads as a game that cannot be read, with no text, and never as empty', () => {
    const fake = new FakeStorage();
    fake.map.set(SLOT_KEYS[2], saveGame(settled()));
    fake.failGet = true;
    // Kill line: the failed read in infoOf in src/ports/saves.ts.
    expect(slotInfo(createStore(fake), 2)).toEqual({ kind: 'unreadable', text: '' });
  });
});
