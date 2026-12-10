// Every old save under tests/fixtures loads in this build, takes 50 random actions that know growth, and after
// every one of them loads back equal and keeps the rules of the storm.

import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadGame, step } from '../src/engine/game';
import type { GameState } from '../src/engine/types';
import { Dice, RULES, check, newTally, randomAction } from './growthStorm';

const SAVES = readdirSync('tests/fixtures').filter((f) => f.startsWith('old-save') && f.endsWith('.json'));

describe('the old saves, played on with growth', () => {
  it('finds the old saves', () => {
    expect(SAVES.length).toBeGreaterThanOrEqual(5);
  });

  for (const name of SAVES) {
    it(`${name} loads, takes 50 actions from each of 20 seeds, and keeps every rule`, () => {
      const text = readFileSync('tests/fixtures/' + name, 'utf8');
      const first = loadGame(text);
      expect(first).not.toBeNull();
      // A second load of the same text gives the same game, salt and all.
      expect(loadGame(text)).toEqual(first);
      const t = newTally();
      for (let seed = 1; seed <= 20; seed++) {
        const dice = new Dice(seed * 31337);
        let s: GameState = first!;
        for (let i = 0; i < 50; i++) {
          const action = randomAction(s, dice);
          const next = step(s, action);
          check(s, action, next, `${name} seed ${seed} action ${i}:`, t);
          s = next;
        }
      }
      for (const rule of RULES) expect([rule, t.broken.get(rule)]).toEqual([rule, []]);
    });
  }
});
