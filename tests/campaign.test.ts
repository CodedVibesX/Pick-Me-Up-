// The careful player's campaign (see campaign.ts): 200 seeded games from a new game, each of at most 150 climbs,
// with the real cast. It uses none of the growth between climbs. Its bounds: it still clears floor 20 in three games
// of four or more, few games end with no named hero left, and the first floors bite in about 30 games of 100.
// Measured on seeds 1 to 200: floor 20 cleared in 92 percent, nobody left in 8, a first session hero lost on floors
// 1 to 3 in 27.

import { describe, expect, it, vi } from 'vitest';
import { campaign, campaignReport } from './campaign';

// Two hundred games take a few seconds here, and longer on a busy machine.
vi.setConfig({ testTimeout: 120_000 });

const GAMES = 200;
const CLIMBS = 150;
/** At least this share of games clears floor 20. */
const CLEARS_20 = 0.75;
/** At most this share of games ends with no named hero left. */
const NOBODY_LEFT = 0.25;
/** In this share of games or more, and no more than the top, someone from the first session dies on floors 1 to 3. */
const FIRST_FLOORS_BITE = 0.22;
const FIRST_FLOORS_TOP = 0.38;

describe('the careful player over 200 games', () => {
  it(`clears floor 20 in ${CLEARS_20} of games or more, ends with nobody named in ${NOBODY_LEFT} or fewer, and loses someone from the first session on floors 1 to 3 in ${FIRST_FLOORS_BITE} to ${FIRST_FLOORS_TOP}`, () => {
    const c = campaign(GAMES, 1, CLIMBS);
    console.log(campaignReport(c));
    expect(c.games).toBe(GAMES);
    expect(c.reached.filter((r) => r >= 20).length / c.games).toBeGreaterThanOrEqual(CLEARS_20);
    expect(c.nobodyLeft / c.games).toBeLessThanOrEqual(NOBODY_LEFT);
    expect(c.firstSessionLostEarly / c.games).toBeGreaterThanOrEqual(FIRST_FLOORS_BITE);
    expect(c.firstSessionLostEarly / c.games).toBeLessThanOrEqual(FIRST_FLOORS_TOP);
  });
});
