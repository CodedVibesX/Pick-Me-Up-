import { describe, expect, it } from 'vitest';
import { LEVEL_CAP, baseStats, gainXp, growStats, maxHpOf, xpToNext } from '../src/engine/leveling';
import { seedRng } from '../src/engine/rng';
import type { HeroState, Role, Stats } from '../src/engine/types';

function makeHero(id: string, role: Role, birthStar = 1): HeroState {
  return {
    id, name: id, named: true, birthStar, star: birthStar, level: 1, xp: 0,
    stats: baseStats(birthStar, role), role, morale: 70, bond: 0, fracture: 0, climber: true,
    scars: 0, survivedClimbs: 0, skillRanks: {}, job: 'none', memory: [], sawEditedVision: false,
  };
}

const ROLES: Role[] = ['front', 'back', 'medic', 'scout', 'caster'];
const KEYS: (keyof Stats)[] = ['strength', 'intelligence', 'stamina', 'agility'];

describe('level caps and xp', () => {
  it('caps by current star', () => {
    expect(LEVEL_CAP).toEqual({ 1: 20, 2: 30, 3: 40, 4: 50, 5: 60, 6: 80 });
  });

  it('needs more xp per level for higher birth stars', () => {
    expect(xpToNext(1, 1)).toBe(100);
    expect(xpToNext(10, 1)).toBe(1000);
    expect(xpToNext(1, 3)).toBe(150);
    expect(xpToNext(4, 5)).toBe(800);
    expect(xpToNext(5, 2)).toBeGreaterThan(xpToNext(5, 1));
  });
});

describe('base stats', () => {
  it('puts a fresh star 1 hero at about 10 in each number', () => {
    for (const role of ROLES) {
      const s = baseStats(1, role);
      for (const k of KEYS) {
        expect(s[k]).toBeGreaterThanOrEqual(8);
        expect(s[k]).toBeLessThanOrEqual(12);
      }
      const sum = KEYS.reduce((a, k) => a + s[k], 0);
      expect(Math.abs(sum - 40)).toBeLessThanOrEqual(1);
    }
  });

  it('uses the base by birth star and tilts by role', () => {
    expect(baseStats(1, 'front')).toEqual({ strength: 10, intelligence: 9, stamina: 12, agility: 10 });
    expect(baseStats(2, 'back')).toEqual({ strength: 12, intelligence: 12, stamina: 11, agility: 14 });
    expect(baseStats(3, 'medic')).toEqual({ strength: 13, intelligence: 15, stamina: 15, agility: 14 });
    expect(baseStats(4, 'scout')).toEqual({ strength: 16, intelligence: 17, stamina: 17, agility: 19 });
    expect(baseStats(5, 'caster')).toEqual({ strength: 19, intelligence: 22, stamina: 20, agility: 20 });
  });
});

describe('growth', () => {
  it('gains 0, 1 or 2 per number, about 1 on average, weighted by role', () => {
    for (const role of ROLES) {
      let rng = seedRng(7);
      const totals: Stats = { strength: 0, intelligence: 0, stamina: 0, agility: 0 };
      const n = 2000;
      for (let i = 0; i < n; i++) {
        const zero: Stats = { strength: 0, intelligence: 0, stamina: 0, agility: 0 };
        let out: Stats;
        [out, rng] = growStats(zero, role, rng);
        for (const k of KEYS) {
          expect([0, 1, 2]).toContain(out[k]);
          totals[k] += out[k];
        }
      }
      const mean = KEYS.reduce((a, k) => a + totals[k], 0) / (n * 4);
      expect(mean).toBeGreaterThan(0.9);
      expect(mean).toBeLessThan(1.1);
      // Uneven: not every number grows at the same pace.
      const means = KEYS.map((k) => totals[k] / n);
      expect(Math.max(...means) - Math.min(...means)).toBeGreaterThan(0.2);
    }
  });

  it('front heroes grow stamina faster than intelligence, casters the other way', () => {
    const avg = (role: Role, key: keyof Stats) => {
      let rng = seedRng(11);
      let t = 0;
      for (let i = 0; i < 1000; i++) {
        let out: Stats;
        [out, rng] = growStats({ strength: 0, intelligence: 0, stamina: 0, agility: 0 }, role, rng);
        t += out[key];
      }
      return t / 1000;
    };
    expect(avg('front', 'stamina')).toBeGreaterThan(avg('front', 'intelligence'));
    expect(avg('caster', 'intelligence')).toBeGreaterThan(avg('caster', 'stamina'));
  });
});

describe('gainXp', () => {
  it('levels up, grows stats and keeps the rest of the xp', () => {
    const hero = makeHero('a', 'front');
    const [after, , gained] = gainXp(hero, 350, seedRng(1));
    // 100 to reach 2, 200 to reach 3, 50 left over.
    expect(gained).toBe(2);
    expect(after.level).toBe(3);
    expect(after.xp).toBe(50);
    const before = KEYS.reduce((a, k) => a + hero.stats[k], 0);
    const now = KEYS.reduce((a, k) => a + after.stats[k], 0);
    expect(now).toBeGreaterThanOrEqual(before);
  });

  it('never mutates its input', () => {
    const hero = makeHero('a', 'back');
    const copy = JSON.parse(JSON.stringify(hero));
    gainXp(hero, 5000, seedRng(2));
    expect(hero).toEqual(copy);
  });

  it('stops at the cap for the current star, not the birth star', () => {
    const hero = makeHero('a', 'front', 1);
    const [capped] = gainXp(hero, 10_000_000, seedRng(3));
    expect(capped.level).toBe(20);
    const promoted = { ...hero, star: 2 };
    const [higher] = gainXp(promoted, 10_000_000, seedRng(3));
    expect(higher.level).toBe(30);
  });

  it('is the same for the same seed', () => {
    const hero = makeHero('a', 'caster');
    expect(gainXp(hero, 4000, seedRng(9))).toEqual(gainXp(hero, 4000, seedRng(9)));
  });
});

describe('max hp', () => {
  it('is 30 plus three per stamina', () => {
    const hero = makeHero('a', 'front');
    expect(maxHpOf(hero)).toBe(30 + 12 * 3);
  });
});
