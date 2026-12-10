// A storm of random actions that knows the actions of growth. Long strings of actions from many seeds, and after
// every single one the rules in growthStorm.ts are checked. A rule broken is kept with the action that broke it.

import { describe, expect, it } from 'vitest';
import { RULES, storm } from './growthStorm';

describe('a storm of random actions that knows growth, checked after every action', () => {
  for (const rule of RULES) {
    it(rule, () => {
      expect(storm().broken.get(rule)).toEqual([]);
    }, 600_000);
  }

  it('reaches the things of growth it is meant to test', () => {
    const seen = storm().seen;
    for (const what of [
      'moved temper', 'moved pickHallmark', 'moved clearTemperCard', 'moved runStart', 'moved runOn', 'moved runHome', 'moved giveGift',
      'moved answerRequest', 'moved upgradeBuilding', 'moved buyRing', 'moved makeCatalyst', 'moved mend', 'moved bind',
      'tempered to 4', 'tempered to 5', 'tempered to 6', 'run hurt', 'hallmark picked', 'request rest', 'request thing', 'request company promised',
      'climb entered before 6', 'climb entered after 6',
    ]) {
      expect([what, seen[what] ?? 0]).not.toEqual([what, 0]);
    }
  }, 600_000);
});
