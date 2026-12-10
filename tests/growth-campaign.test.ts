// The player who grows (see campaign-growth.ts), beside the careful player. The player finishes its games, every
// action it sends is one the rules take, and with every switch off it plays exactly as the careful player does.
//
// The balance bounds, measured on seeds 1 to 200: the player who grows clears floor 20 in 94 percent and the careful
// player in 92; nobody is left in 6 and 8; a first session hero is lost on floors 1 to 3 in 27 for both, since no
// growth acts before floor 6 is cleared; the first tempering comes by floor 8 in about 90 games of 100; and the
// player who grows still dies on the boss floors, 0.17, 0.26 and 0.20 deaths a climb on floors 10, 15 and 20.
// The boss floors swing hard from one hundred seeds to the next: on seeds 1 to 100 floor 15 killed nobody who grows,
// so the bounds are read over 200 games.

import { describe, expect, it, vi } from 'vitest';
import { saveGame } from '../src/engine/game';
import { carefulGame, type Campaign } from './campaign';
import { ALL_OFF, ALL_ON, growthCampaign, growthGame, growthLines, playerLines, type Switches } from './campaign-growth';

vi.setConfig({ testTimeout: 300_000 });

const GAMES = Number(process.env.GROWTH_GAMES ?? 200);
const CLIMBS = 150;
/** In at least this share of games the player tempers someone. */
const TEMPERS = 0.9;
/** In at least this share of games the first tempering comes by floor 8. */
const TEMPER_BY_8 = 0.75;
/** The player who grows clears floor 20 in this share of games. */
const GROWN_CLEARS: [number, number] = [0.89, 0.98];
/** The careful player still clears floor 20 in this share or more, and ends with nobody in this share or fewer. */
const CAREFUL_CLEARS = 0.75;
const NOBODY_LEFT = 0.25;
/** The player who grows ends with nobody in this share of games or fewer. */
const GROWN_NOBODY = 0.15;
/** Growth may clear floor 20 in at most this many more games of each hundred than the careful player. */
const GAP = 0.1;
/** For both players, a first session hero is lost on floors 1 to 3 in this share of games. */
const FIRST_FLOORS: [number, number] = [0.22, 0.38];
/** Every boss floor still costs the player who grows at least this many deaths a climb. */
const BOSS_DEATHS = 0.05;

const cleared = (c: Campaign) => c.reached.filter((r) => r >= 20).length / c.games;
const deathsOn = (c: Campaign, floor: number) => (c.deathsByFloor[floor] ?? 0) / Math.max(1, c.climbsByFloor[floor] ?? 0);

describe('the player who grows', () => {
  it(`plays ${GAMES} games to the end, sends only actions the rules take, tempers early, and keeps to the balance bounds`, () => {
    const grown = growthCampaign(GAMES, 1, CLIMBS, ALL_ON);
    // The careful player played through the same hooks with every switch off, so its growth numbers can be read too.
    const careful = growthCampaign(GAMES, 1, CLIMBS, ALL_OFF);
    console.log([...playerLines('careful player', careful.c), ...growthLines(careful), ...playerLines('player who grows', grown.c), ...growthLines(grown)].join('\n'));
    expect(grown.c.games).toBe(GAMES);
    expect(grown.g.refused).toEqual([]);
    expect(grown.g.taken).toBe(grown.g.sent);
    expect(grown.g.temperings).toBeGreaterThan(0);
    expect(grown.g.firstTemper.filter((f) => f !== null).length / GAMES).toBeGreaterThanOrEqual(TEMPERS);
    // Every kind of growth was used at least once over these games.
    expect(grown.g.runs.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    expect(grown.g.gifts).toBeGreaterThan(0);
    expect(grown.g.trackDays).toBeGreaterThan(0);
    expect(grown.g.levels).toBeGreaterThan(0);
    expect(grown.g.answered.yes + grown.g.answered.no).toBeGreaterThan(0);

    // The balance of the two players.
    expect(grown.g.firstTemper.filter((f) => f !== null && f <= 8).length / GAMES, 'first tempering by floor 8').toBeGreaterThanOrEqual(TEMPER_BY_8);
    expect(cleared(grown.c), 'floor 20, player who grows').toBeGreaterThanOrEqual(GROWN_CLEARS[0]);
    expect(cleared(grown.c), 'floor 20, player who grows').toBeLessThanOrEqual(GROWN_CLEARS[1]);
    expect(cleared(careful.c), 'floor 20, careful player').toBeGreaterThanOrEqual(CAREFUL_CLEARS);
    expect(careful.c.nobodyLeft / GAMES, 'nobody left, careful player').toBeLessThanOrEqual(NOBODY_LEFT);
    expect(grown.c.nobodyLeft / GAMES, 'nobody left, player who grows').toBeLessThanOrEqual(GROWN_NOBODY);
    expect(cleared(grown.c) - cleared(careful.c), 'the gap on floor 20').toBeLessThanOrEqual(GAP);
    for (const c of [careful.c, grown.c]) {
      expect(c.firstSessionLostEarly / GAMES, 'first floors').toBeGreaterThanOrEqual(FIRST_FLOORS[0]);
      expect(c.firstSessionLostEarly / GAMES, 'first floors').toBeLessThanOrEqual(FIRST_FLOORS[1]);
    }
    for (const f of [10, 15, 20]) expect(deathsOn(grown.c, f), `deaths a climb on floor ${f}, player who grows`).toBeGreaterThanOrEqual(BOSS_DEATHS);
  });

  it('with every switch off plays the careful game, move for move', () => {
    for (let seed = 1; seed <= 3; seed++) expect(saveGame(growthGame(seed, ALL_OFF, 60))).toBe(saveGame(carefulGame(seed, 60)));
  });

  it('turns each kind of growth off alone', () => {
    const kinds: (keyof Switches)[] = ['runs', 'tempering', 'gifts', 'requests', 'buildings', 'training'];
    for (const k of kinds) {
      const out = growthCampaign(4, 1, 80, { ...ALL_ON, [k]: false });
      expect(out.g.refused).toEqual([]);
      if (k === 'runs') expect(out.g.runs.reduce((a, b) => a + b, 0)).toBe(0);
      if (k === 'tempering') expect(out.g.temperings).toBe(0);
      if (k === 'gifts') expect(out.g.gifts).toBe(0);
      if (k === 'requests') expect(out.g.answered.yes + out.g.answered.no).toBe(0);
      if (k === 'buildings') expect(out.g.levels + out.g.rings + out.g.mends).toBe(0);
      if (k === 'training') expect(out.g.trackDays).toBe(0);
    }
  });
});
