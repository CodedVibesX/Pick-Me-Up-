// Rules about the cast and the summon pool that hold for any cast size.
// Each test file that calls these runs them against the cast it sees: summon.test.ts and adv-binding.test.ts
// against the real roster file, and roster-pool.test.ts with the fixture roster mocked in. So every rule here
// is proven both with roster.json empty and with roster heroes in the cast.

import { describe, expect, it } from 'vitest';
import { CAST } from '../../src/data/cast';
import { isDead, newGame, step } from '../../src/engine/game';
import { PITY_AT, bedsFree, poolLeft, pullOnce } from '../../src/engine/summon';
import type { Action, GameState } from '../../src/engine/types';
import original from './original-cast.json';

const ROLES = ['front', 'back', 'medic', 'scout', 'caster'];

/** A game past the first session, with plenty of beds and money. */
function rich(seed: number): GameState {
  return { ...newGame(seed), phase: 'hall', dormLevel: 14, grit: 1_000_000_000, keystones: 1_000_000_000 };
}

export function castRules(): void {
  describe('the cast, as rules for any size', () => {
    it('every hero has a star from 1 to 5, a role, and an id of its own', () => {
      // Kill line: the CAST line in src/data/cast.ts and fromRoster in src/data/roster.ts.
      for (const h of CAST) {
        expect(Number.isInteger(h.star) && h.star >= 1 && h.star <= 5, h.id).toBe(true);
        expect(ROLES, h.id).toContain(h.role);
      }
      expect(new Set(CAST.map((h) => h.id)).size).toBe(CAST.length);
    });

    it('the 12 written heroes come first, in their own order', () => {
      // Kill line: the CAST line in src/data/cast.ts, which puts the 12 before the roster heroes.
      expect(CAST.slice(0, 12).map((h) => h.id)).toEqual(original.map((h) => h.id));
    });

    it('offers exactly three one star tutorial picks', () => {
      const picks = CAST.filter((h) => h.tutorialPick);
      expect(picks.map((h) => h.id)).toEqual(['hesper', 'tobin', 'mave']);
      expect(picks.every((h) => h.star === 1)).toBe(true);
    });
  });

  describe('the pool, as rules for any size', () => {
    it('pauses the guarantee once no five star is left to give', () => {
      const fives = CAST.filter((h) => h.star === 5).map((h) => h.id);
      expect(fives.length).toBeGreaterThan(0);
      const { result, state } = pullOnce({ ...rich(5), everOwned: fives, pity: PITY_AT - 1 }, 'premium');
      expect(result.star).toBeLessThan(5);
      expect(result.pityFired).toBe(false);
      expect(state.pity).toBe(0);
    });

    it('never offers an owned hero, and shrinks by one for each named hero called', () => {
      // Kill line: the everOwned check in poolLeft in src/engine/summon.ts.
      let state = rich(11);
      const callable = CAST.filter((h) => !h.retired).length;
      const ids: string[] = [];
      for (let i = 0; i < 60; i++) {
        const stepped = pullOnce(state, i % 3 === 0 ? 'premium' : 'standard');
        state = stepped.state;
        ids.push(stepped.result.heroId);
        const pool = poolLeft(state).map((h) => h.id);
        for (const id of state.everOwned) expect(pool).not.toContain(id);
      }
      expect(new Set(ids).size).toBe(ids.length);
      const named = ids.filter((id) => !id.startsWith('spare-'));
      expect(poolLeft(state).length).toBe(callable - named.length);
    });

    it('never offers a retired hero, by star or in all', () => {
      // Kill line: the retired check in poolLeft in src/engine/summon.ts.
      const retired = CAST.filter((h) => h.retired).map((h) => h.id);
      const state = rich(3);
      for (const star of [undefined, 1, 2, 3, 4, 5]) {
        for (const h of poolLeft(state, star)) expect(retired).not.toContain(h.id);
      }
      expect(poolLeft(state).length).toBe(CAST.length - retired.length);
    });
  });
}

/** Frees beds by binding: the host is a spare hand when there is one, else the named hero with the least strain. */
function freeBeds(s: GameState): GameState {
  const hosts = [...s.roster].sort((a, b) => Number(a.named) - Number(b.named) || a.fracture - b.fracture);
  const host = hosts.find((h) => h.fracture < 5)!;
  const donors = s.roster.filter((h) => h.id !== host.id).slice(0, 3).map((h) => h.id);
  return step(s, { type: 'bind', hostId: host.id, donorIds: donors });
}

export function poolDryRules(): void {
  it('the dead never come back through the Call: pull while binding frees beds, until nobody named is left to call', () => {
    // Kill line: the everOwned check in poolLeft in src/engine/summon.ts, and the everOwned line in pullOnce.
    let checked = false;
    for (let seed = 1; seed <= 30 && !checked; seed++) {
      let s = [
        { type: 'begin' }, { type: 'pickTutorial', id: 'hesper' }, { type: 'pull', banner: 'standard', count: 10 }, { type: 'answerOffer', accept: true },
      ].reduce((st, a) => step(st, a as Action), newGame(seed));
      if (!s.ossuary.some((d) => d.cause === 'synthesis' && d.named)) continue;
      checked = true;
      // Twelve beds only, so the roster fills and binding has to make room. Money is no limit.
      s = { ...s, highestFloor: 3, grit: 1_000_000_000, keystones: 1_000_000_000 };
      let binds = 0;
      for (let i = 0; i < 3000 && poolLeft(s).length > 0; i++) {
        if (bedsFree(s) < 1) {
          const before = s.ossuary.length;
          s = freeBeds(s);
          binds += 1;
          expect(s.ossuary.length).toBeGreaterThan(before);
        }
        s = step(s, { type: 'pull', banner: i % 2 ? 'premium' : 'standard', count: 1 });
        const pool = poolLeft(s).map((h) => h.id);
        for (const d of s.ossuary) {
          expect(pool).not.toContain(d.id);
          expect(s.lastSummon.some((r) => r.heroId === d.id)).toBe(false);
        }
        // Nobody is on the roster twice, and nobody dead is on it at all.
        expect(new Set(s.roster.map((h) => h.id)).size).toBe(s.roster.length);
        expect(s.roster.some((h) => isDead(s, h.id))).toBe(false);
      }
      expect(poolLeft(s)).toEqual([]);
      expect(binds).toBeGreaterThan(0);
      // Every named hero who can be called was called once, living or dead, and the retired never were.
      const callable = CAST.filter((h) => !h.retired).map((h) => h.id);
      for (const id of callable) expect(s.everOwned, id).toContain(id);
      for (const h of CAST.filter((x) => x.retired)) expect(s.everOwned).not.toContain(h.id);
    }
    expect(checked).toBe(true);
  });
}
