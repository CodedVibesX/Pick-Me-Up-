// Lots: the same save always draws the same, a backup loaded again draws nothing new, and no screen reads a lot.

import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { loadGame, saveGame, step } from '../src/engine/game';
import { TEMPER_STEPS } from '../src/engine/tempering';
import { startingRanks } from '../src/engine/summon';
import type { Action, GameState, HeroState, Role } from '../src/engine/types';
import { away, hall, makeHero } from './helpers';
import { sameData } from './sameData';

const def = (id: string) => CAST.find((c) => c.id === id)!;
const cast = (id: string, extra: Partial<HeroState> = {}): HeroState =>
  makeHero(id, def(id).role as Role, def(id).star, { skillRanks: startingRanks(def(id).skills, def(id).star), ...extra });

function midGame(seed: number): GameState {
  const pella = cast('pella', { level: TEMPER_STEPS[4].level, skillRanks: { ...startingRanks(def('pella').skills, 3), [def('pella').skills[0].id]: 2 } });
  return hall([pella, cast('tobin', { level: 3 }), cast('kit', { level: 9 }), cast('hesper', { morale: 45 })], seed, {
    highestFloor: 8, floorsKnown: [1, 2, 3, 4, 5, 6, 7, 8], day: 5, lastSeenDate: '2030-01-01',
    stones: { ember: 2, tide: 2, gale: 2 }, catalysts: 0, grit: 20000, keystones: 200,
  });
}

/** What the same actions give from a backup loaded twice over. */
function twice(s: GameState, actions: Action[]): [GameState, GameState] {
  const text = saveGame(s);
  const run = () => actions.reduce((g, a) => step(g, a), loadGame(text)!);
  return [run(), run()];
}

describe('the same save draws the same lots', () => {
  it('for runs, presses, offers and requests, over 40 saves', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = midGame(seed);
      const actions: Action[] = [
        { type: 'makeCatalyst', sure: false }, { type: 'makeCatalyst', sure: false }, { type: 'makeCatalyst', sure: true },
        { type: 'temper', id: 'pella' }, { type: 'pickHallmark', id: 'pella', hallmark: 'x' }, { type: 'clearTemperCard' },
        { type: 'runStart', ids: ['tobin', 'kit'] }, { type: 'runOn' }, { type: 'runHome' },
        { type: 'returnTo', today: '2030-01-02' }, { type: 'returnTo', today: '2030-01-03' }, { type: 'returnTo', today: '2030-01-04' },
      ];
      const [a, b] = twice(s, actions);
      expect(sameData(a, b)).toBeNull();
    }
  });

  it('a run lot follows the place in the party, not who stands there', () => {
    // Two heroes of the same level swapped: the hurt falls on the same place.
    for (let salt = 1; salt <= 200; salt++) {
      const s = hall([cast('tobin', { level: 3 }), cast('kit', { level: 3 }), cast('mave', { level: 3 })], 1, { highestFloor: 8, day: 5, salt });
      const a = step(s, { type: 'runStart', ids: ['tobin', 'kit'] }).run!;
      const b = step(s, { type: 'runStart', ids: ['kit', 'tobin'] }).run!;
      expect(a.hurt.map((id) => a.party.indexOf(id))).toEqual(b.hurt.map((id) => b.party.indexOf(id)));
    }
  });

  it('a press keyed on the count of presses gives the same result after a reload, and a different count can give another', () => {
    const results = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const s = midGame(seed);
      const [a, b] = twice(s, [{ type: 'makeCatalyst', sure: false }]);
      expect(a.catalysts).toBe(b.catalysts);
      results.add(a.catalysts);
    }
    expect([...results].sort()).toEqual([0, 1]);
  });

  it('an old save with no salt gets the same salt on every load, so its lots do not move', () => {
    for (const f of readdirSync('tests/fixtures').filter((n) => n.startsWith('old-save'))) {
      const text = readFileSync('tests/fixtures/' + f, 'utf8');
      expect(JSON.parse(text).salt).toBeUndefined();
      expect(loadGame(text)!.salt).toBe(loadGame(text)!.salt);
      const once = loadGame(text)!;
      expect(loadGame(saveGame(once))!.salt).toBe(once.salt);
    }
  });

  it('a day turned twice from the same backup brings the same request', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = midGame(seed);
      expect(sameData(away(s, 3).request, away(loadGame(saveGame(s))!, 3).request)).toBeNull();
    }
  });
});

describe('no screen reads a lot', () => {
  it('no file under src/ui calls lot, a press, an offer draw, a request draw or a run draw', () => {
    const hits: string[] = [];
    for (const f of readdirSync('src/ui').filter((n) => /\.tsx?$/.test(n))) {
      const text = readFileSync('src/ui/' + f, 'utf8');
      for (const name of [/(?<![A-Za-z])lot\(/, /pressWorks/, /drawOffer/, /drawRequest/, /drawnHurt/, /engine\/lots/]) if (name.test(text)) hits.push(`${f}: ${name}`);
    }
    expect(hits).toEqual([]);
  });
});
