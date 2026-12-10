// The limits of the design, held by test: nothing from growth acts in a fight before floor 6 is cleared, no seventh
// step, no currency buys a survival roll, and the banned word is nowhere.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { joinedLate } from '../src/data/skills';
import { loadGame, saveGame, step } from '../src/engine/game';
import { TEMPER_STEPS, canTemper } from '../src/engine/tempering';
import { gainXp, growStats, xpToNext } from '../src/engine/leveling';
import { seedRng } from '../src/engine/rng';
import { BASE_RANK_CAP, gainProgress, rankCap, trackPlaces } from '../src/engine/progress';
import { stoneOfDay } from '../src/engine/stoneRun';
import { startingRanks } from '../src/engine/summon';
import type { GameState, HeroState, Role } from '../src/engine/types';
import { away, hall, makeHero, play, setupOf } from './helpers';

const def = (id: string) => CAST.find((c) => c.id === id)!;
const cast = (id: string, extra: Partial<HeroState> = {}): HeroState =>
  makeHero(id, def(id).role as Role, def(id).star, { skillRanks: startingRanks(def(id).skills, def(id).star), level: 6, ...extra });

const PARTY = ['fergus', 'tobin', 'pella', 'wenna', 'kit'];
const HOME = ['ambrose', 'hesper', 'vida', 'everard'];

/** A game with nothing of growth in it: every hero at their birth star, in good heart, with the ranks they arrive with. */
function plainGame(highest: number, seed: number): GameState {
  return hall([...PARTY, ...HOME].map((id) => cast(id, { morale: 70 })), seed, {
    highestFloor: highest, floorsKnown: Array.from({ length: highest }, (_, i) => i + 1), day: 9, lastSeenDate: '2030-01-01',
  });
}

/** Picked hallmarks of the party, as many as the raised star gives slots, on top of a born one for those born at four or five. */
const PICKS: Record<string, { star: number; hallmarks: string[]; offer?: string[] }> = {
  pella: { star: 5, hallmarks: ['break_mend', 'heavy_hand'] },
  tobin: { star: 4, hallmarks: ['blow_warning'] },
  fergus: { star: 5, hallmarks: ['thick_skin'] },
  wenna: { star: 6, hallmarks: ['own_way'] },
  kit: { star: 5, hallmarks: ['sure_gear'], offer: ['quick_start', 'braced'] },
};

/** Skills with no number to grow, which read only their rank table and seasoned effect: here at rank 8, past 5 and seasoned. */
const TABLE_RANKS: Record<string, Record<string, number>> = {
  fergus: { fergus_next_watch: 8, fergus_hold_the_door: 8 },
  wenna: { wenna_long_night: 8 },
};

/**
 * The plain game, and the same game with every field of growth filled: hallmarks picked and offered, Low Mood for three
 * of the party, ranks past 5 on skills that read their rank table and seasoned effect, the training ground at its top,
 * stones, catalysts, a request, favour and gifts. A tempering also raises the four numbers, and that is not held back,
 * so here the star alone is raised, to give the hallmarks their slots. The test after these shows the numbers.
 */
function twoGames(highest: number, seed: number): [GameState, GameState] {
  const plain = plainGame(highest, seed);
  const filled: GameState = {
    ...plain,
    salt: 12345, presses: 7, stones: { ember: 3, tide: 2, gale: 5 }, catalysts: 2, runDay: 8, lastRequestDay: 6, mendDay: 8,
    tier: 2, buildings: { ...plain.buildings, training: 6 },
    request: { id: 'tobin', kind: 'company', what: 'ambrose', since: 9, promised: true },
    roster: plain.roster.map((h) => ({
      ...h,
      star: PICKS[h.id]?.star ?? h.star,
      hallmarks: PICKS[h.id]?.hallmarks ?? [],
      hallmarkOffer: PICKS[h.id]?.offer ?? null,
      skillRanks: { ...h.skillRanks, ...TABLE_RANKS[h.id] },
      morale: ['tobin', 'pella', 'kit'].includes(h.id) ? 25 : h.morale,
      favour: 2, giftsKnown: ['rope', 'iron'], giftDay: 8, daysOut: 3, lastRise: [1, 1, 2, 0],
    })),
  };
  return [plain, filled];
}

const fightOf = (s: GameState, floor: number) => {
  const slots = floor === 9 || [3, 5].includes(floor) && false ? PARTY : PARTY;
  let after = step(s, { type: 'enterClimb', setup: setupOf(floor, slots, 'fergus') });
  if (!after.climb) {
    // A narrow floor takes one in front.
    after = step(s, { type: 'enterClimb', setup: setupOf(floor, ['fergus', '', 'pella', 'wenna', 'kit'], 'fergus') });
  }
  expect(after.climb).not.toBeNull();
  for (let i = 0; i < 400 && after.climb && !after.climb.done; i++) after = step(after, after.climb.pause ? { type: 'climbRound' } : { type: 'climbSkip' });
  const log = after.climb!.log.map((l) => l.text);
  const end = step(after, { type: 'climbConclude' });
  const o = end.lastResult!.outcome;
  // Growth by use shows on the card as the skills that grew.
  return JSON.stringify({ log, cleared: o.cleared, checks: o.checks, standing: o.standing, grew: o.grew ?? [] });
};

describe('nothing from growth acts in a fight before floor 6 is cleared', () => {
  for (let floor = 1; floor <= 6; floor++) {
    it(`floor ${floor}: a plain game and one with every growth field filled, low mood included, fight the same over 25 seeds`, () => {
      for (let seed = 1; seed <= 25; seed++) {
        const [plain, filled] = twoGames(floor - 1, seed);
        expect(fightOf(filled, floor)).toBe(fightOf(plain, floor));
      }
    });
  }

  it('and the fields do reach the fight once floor 6 is cleared, so the test above can see them', () => {
    let differ = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const [plain, filled] = twoGames(6, seed);
      if (fightOf(filled, 7) !== fightOf(plain, 7)) differ += 1;
    }
    expect(differ).toBeGreaterThan(0);
  });

  it('accepted: the five written skills act from floor 1, as a part of the fight and not of growth', () => {
    // The same plain game, once without the written skills that joined the fight later: a climb takes them only from a hero who holds them.
    const without = (s: GameState): GameState => ({
      ...s, roster: s.roster.map((h) => ({ ...h, skillRanks: Object.fromEntries(Object.entries(h.skillRanks).filter(([id]) => !joinedLate(id))) })),
    });
    const held = plainGame(0, 1).roster.flatMap((h) => Object.keys(h.skillRanks).filter((id) => joinedLate(id)));
    expect(held.length).toBeGreaterThan(0);
    let differ = 0;
    for (let seed = 1; seed <= 25; seed++) if (fightOf(plainGame(0, seed), 1) !== fightOf(without(plainGame(0, seed)), 1)) differ += 1;
    expect(differ).toBeGreaterThan(0);
  });

  it('accepted: the numbers of a hero who was tempered early are theirs on any floor', () => {
    // Pella tempered once before floor 6: the star, and the rise it gave to each of the four numbers.
    const rise = TEMPER_STEPS[4].rise;
    const tempered = (s: GameState): GameState => ({
      ...s,
      roster: s.roster.map((h) => (h.id === 'pella' ? { ...h, star: 4, stats: Object.fromEntries(Object.entries(h.stats).map(([k, v]) => [k, v + rise])) as HeroState['stats'] } : h)),
    });
    for (let floor = 1; floor <= 5; floor++) {
      let differ = 0;
      for (let seed = 1; seed <= 25; seed++) if (fightOf(tempered(plainGame(floor - 1, seed)), floor) !== fightOf(plainGame(floor - 1, seed), floor)) differ += 1;
      expect([floor, differ > 0]).toEqual([floor, true]);
    }
  });

  it('accepted: a training ground level gives its extra place at the track at once, before floor 6', () => {
    const four = ['tobin', 'pella', 'hesper', 'vida'];
    let s = hall(four.map((id) => cast(id)), 1, { highestFloor: 2, floorsKnown: [1, 2], lastSeenDate: '2030-01-01' });
    for (const id of four) s = step(s, { type: 'setJob', id, job: 'training', push: false });
    // Three places at level 1: the fourth waits.
    expect(s.roster.filter((h) => h.job === 'training').length).toBe(3);
    s = step(s, { type: 'upgradeBuilding', building: 'training' });
    expect(s.buildings.training).toBe(2);
    expect(trackPlaces(s)).toBe(4);
    s = step(s, { type: 'setJob', id: 'vida', job: 'training', push: false });
    expect(s.roster.filter((h) => h.job === 'training').length).toBe(4);
    // The rank cap stays at 5 all the same.
    expect(rankCap(s)).toBe(BASE_RANK_CAP);
  });

  it('no skill passes rank 5 before floor 6 is cleared, whatever level the training ground has', () => {
    for (let highest = 2; highest <= 6; highest++) {
      const s = hall([cast('tobin')], 1, { highestFloor: highest, tier: 2, buildings: { ...hall([], 1).buildings, training: 6 } });
      const cap = rankCap(s);
      expect([highest, cap]).toEqual([highest, highest < 6 ? BASE_RANK_CAP : 10]);
      // A whole season at the track, or of gifts and runs, takes a skill only to the cap.
      const grown = gainProgress(s.roster[0], 500, cap);
      for (const rank of Object.values(grown.hero.skillRanks)) expect(rank).toBeLessThanOrEqual(cap);
      // The level still gives its places at the track at once.
      expect(trackPlaces(s)).toBe(8);
    }
  });

  it('the track at the training ground of level 2, before floor 6, takes no skill past rank 5', () => {
    let s = hall([cast('tobin', { skillRanks: Object.fromEntries(Object.keys(startingRanks(def('tobin').skills, 3)).map((k) => [k, 4])) }), cast('pella')], 1, {
      highestFloor: 2, floorsKnown: [1, 2], lastSeenDate: '2030-01-01',
    });
    s = step(s, { type: 'upgradeBuilding', building: 'training' });
    expect(s.buildings.training).toBe(2);
    s = step(s, { type: 'setJob', id: 'tobin', job: 'training', push: false });
    s = away(s, 40);
    const ranks = Object.values(s.roster.find((h) => h.id === 'tobin')!.skillRanks);
    expect(Math.max(...ranks)).toBe(5);
  });

  it('accepted: the lean of each hero shapes level ups from level 6, whatever floor is cleared', () => {
    let differ = 0;
    for (const id of CAST.map((c) => c.id)) {
      for (let seed = 1; seed <= 20; seed++) {
        const h = cast(id, { level: 5, xp: 0 });
        const [grown] = gainXp(h, xpToNext(5, h.birthStar), seedRng(seed));
        const [plain] = growStats(h.stats, h.role, seedRng(seed), null);
        if (grown.level === 6 && JSON.stringify(grown.stats) !== JSON.stringify(plain)) differ += 1;
      }
    }
    expect(differ).toBeGreaterThan(0);
  });

  it('the training ground sells the level that opens rank 6 once floor 2 is cleared, for 1500 of the 10000 Grit a game starts with', () => {
    const s = hall([cast('tobin')], 1, { highestFloor: 2 });
    const after = step(s, { type: 'upgradeBuilding', building: 'training' });
    expect(after.buildings.training).toBe(2);
    expect(after.grit).toBe(s.grit - 1500);
  });

  it('accepted: a hero can be tempered before floor 6 is cleared, from three stone runs after floor 5', () => {
    // Pella at the level and rank of the first step, a catalyst bought from the Guild, and three days of runs.
    let s = hall([cast('pella', { level: TEMPER_STEPS[4].level, skillRanks: { ...startingRanks(def('pella').skills, 3), [def('pella').skills[0].id]: 2 } }), cast('tobin')], 1, {
      highestFloor: 5, floorsKnown: [1, 2, 3, 4, 5], day: 3, lastSeenDate: '2030-01-01', keystones: 100,
    });
    s = step(s, { type: 'makeCatalyst', sure: true });
    expect(s.catalysts).toBe(1);
    const kinds = new Set<string>();
    for (let salt = 1; kinds.size < 3 && salt < 50; salt++) {
      // Each day a run of three may bring home the stone of the day. Days are turned by coming back.
      const kind = stoneOfDay(s.day);
      const ran = step({ ...s, salt }, { type: 'runStart', ids: ['tobin'] });
      if (ran.run && ran.run.stones > 0) {
        s = away(play(ran, [{ type: 'runHome' }, { type: 'runHome' }]), 1);
        kinds.add(kind);
      } else s = away(s, 1);
    }
    expect(s.highestFloor).toBe(5);
    expect(s.stones.ember >= 1 && s.stones.tide >= 1 && s.stones.gale >= 1).toBe(true);
    expect(canTemper(s, s.roster.find((h) => h.id === 'pella')!)).toBe(true);
    const t = step(s, { type: 'temper', id: 'pella' });
    expect(t.roster.find((h) => h.id === 'pella')!.star).toBe(4);
  });
});

describe('the top of the ladder and money', () => {
  it('no seventh step: a six star with everything in hand cannot be tempered, and a load keeps six', () => {
    const wenna = cast('wenna', { star: 6, level: 60, skillRanks: Object.fromEntries(Object.keys(startingRanks(def('wenna').skills, 5)).map((k) => [k, 10])) });
    const s = hall([wenna, cast('tobin')], 1, { highestFloor: 20, stones: { ember: 99, tide: 99, gale: 99 }, catalysts: 9, tier: 2, buildings: { ...hall([], 1).buildings, training: 6 } });
    expect(TEMPER_STEPS[7]).toBeUndefined();
    expect(step(s, { type: 'temper', id: 'wenna' })).toBe(s);
    expect(loadGame(saveGame(s))!.roster[0].star).toBe(6);
  });

  it('a save that claims a star of 7 or more loads with nothing past the ladder offered', () => {
    const wenna = cast('wenna', { star: 7 });
    const loaded = loadGame(saveGame(hall([wenna], 1, { highestFloor: 20 })));
    // The save check allows 7. Nothing offers an eighth.
    if (loaded) expect(step(loaded, { type: 'temper', id: 'wenna' })).toBe(loaded);
  });

  it('no action that spends Grit or Keystones changes a death check', () => {
    // The only actions that spend are buildings, gifts, catalysts, mends and the old summons. None of them is taken
    // inside a climb, and a climb copies everything it reads when it starts. So a purchase during a climb changes nothing.
    let s = hall(PARTY.map((id) => cast(id)), 3, { highestFloor: 9, floorsKnown: [1, 2, 3, 4, 5, 6, 7, 8, 9], day: 4, lastSeenDate: '2030-01-01', grit: 90000, keystones: 900 });
    s = step(s, { type: 'enterClimb', setup: setupOf(9, ['fergus', '', 'pella', 'wenna', 'kit'], 'fergus') });
    expect(s.climb).not.toBeNull();
    const spent = play(s, [
      { type: 'upgradeBuilding', building: 'training' }, { type: 'makeCatalyst', sure: true }, { type: 'makeCatalyst', sure: false },
      { type: 'giveGift', id: 'tobin', thing: 'white_chalk' },
    ]);
    const finish = (g: GameState) => {
      let a = g;
      for (let i = 0; i < 400 && a.climb && !a.climb.done; i++) a = step(a, a.climb.pause ? { type: 'climbRound' } : { type: 'climbSkip' });
      return step(a, { type: 'climbConclude' }).lastResult!.outcome.checks;
    };
    expect(finish(spent)).toEqual(finish(s));
  });
});

describe('words', () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : [p];
    });
  const banned = new RegExp('en' + 'grav', 'i');

  it('the banned word is in no file of the source, the tests or the docs', () => {
    const hits = [...files('src'), ...files('tests'), ...files('docs'), ...files('heroes')].filter((p) => !p.includes('fixtures') && banned.test(readFileSync(p, 'utf8')));
    expect(hits).toEqual([]);
  });

  it('no string in a growth data file or words object has an em dash, an en dash, or a hyphen between words', () => {
    const growth = ['src/data/hallmarks.ts', 'src/data/gifts.ts', 'src/data/asks.ts', 'src/data/leans.ts', 'src/data/temperLines.ts',
      'src/ui/Tempering.tsx', 'src/ui/StoneRun.tsx', 'src/ui/Hallmarks.tsx', 'src/ui/Gifts.tsx', 'src/ui/Requests.tsx', 'src/ui/Buildings.tsx', 'src/ui/SkillNotes.tsx',
      'src/engine/stoneRun.ts', 'src/engine/requests.ts', 'src/engine/gifts.ts', 'src/engine/tempering.ts', 'src/engine/buildings.ts', 'src/data/skills.ts', 'src/engine/combat.ts'];
    const bad: string[] = [];
    for (const f of growth) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
        const str = m[1] ?? m[2] ?? '';
        if (!/\s/.test(str) || /^[a-z0-9\-\s:()]+$/.test(str)) continue;
        if (/[\u2013\u2014]/.test(str) || /[A-Za-z]-[A-Za-z]/.test(str.replace(/\$\{[^}]*\}/g, ''))) bad.push(`${f}: ${str.slice(0, 80)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
