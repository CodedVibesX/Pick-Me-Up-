// The careful player's campaign (see campaign.ts): 200 seeded games from a new game, each of at most 150 climbs,
// with the real cast. Its three bounds: most games clear floor 20, few end with no named hero left, and the first
// floors still bite.

import { describe, expect, it, vi } from 'vitest';
import { campaign, campaignReport } from './campaign';

// Two hundred games take a few seconds here, and longer on a busy machine.
vi.setConfig({ testTimeout: 120_000 });

const GAMES = 200;
const CLIMBS = 150;
/** At least this share of games clears floor 20. */
const CLEARS_20 = 0.6;
/** At most this share of games ends with no named hero left. */
const NOBODY_LEFT = 0.25;
/** In at least this share of games someone from the first session dies on floors 1 to 3. */
const FIRST_FLOORS_BITE = 0.25;

describe('the careful player over 200 games', () => {
  it(`clears floor 20 in ${CLEARS_20} of games or more, ends with nobody named in ${NOBODY_LEFT} or fewer, and loses someone from the first session on floors 1 to 3 in ${FIRST_FLOORS_BITE} or more`, () => {
    const c = campaign(GAMES, 1, CLIMBS);
    console.log(campaignReport(c));
    expect(c.games).toBe(GAMES);
    expect(c.reached.filter((r) => r >= 20).length / c.games).toBeGreaterThanOrEqual(CLEARS_20);
    expect(c.nobodyLeft / c.games).toBeLessThanOrEqual(NOBODY_LEFT);
    expect(c.firstSessionLostEarly / c.games).toBeGreaterThanOrEqual(FIRST_FLOORS_BITE);
  });
});
