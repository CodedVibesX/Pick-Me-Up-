// Floor 1 with the people a new game really gives. This is a report, not a band: it prints the numbers.
// Each seed plays the first session by rule: begin, pick a first hero, ten pulls on the standard call,
// turn down the warden's offer, give climber bunks to as many as there are, then send the best five at
// level 1 to floor 1 on the steady tactic. Best means the most stars, and among those the cast order.

import { describe, expect, it, vi } from 'vitest';
import { castById } from '../src/data/cast';
import { climberBunks, newGame, step } from '../src/engine/game';
import type { ClimbSetup, GameState, HeroState } from '../src/engine/types';
import { play } from './helpers';

// Two hundred first sessions and climbs. On a busy machine that can take longer than the usual five seconds.
vi.setConfig({ testTimeout: 120_000 });

const SEEDS = 200;
const FIRST = ['hesper', 'tobin', 'mave'];

/** The first session up to the Hall, with as many climbers as there are bunks. */
function firstSession(seed: number): GameState {
  let s = play(newGame(seed), [
    { type: 'begin' },
    { type: 'pickTutorial', id: FIRST[seed % FIRST.length] },
    { type: 'pull', banner: 'standard', count: 10 },
    { type: 'answerOffer', accept: false },
  ]);
  const named = [...s.roster].filter((h) => h.named).sort((a, b) => b.star - a.star);
  for (const h of named) {
    const bunks = climberBunks(s);
    if (bunks.used >= bunks.total) break;
    s = step(s, { type: 'setClimber', id: h.id, climber: true });
  }
  return s;
}

/** Front heroes in front, the rest behind, at most five. */
function partyOf(s: GameState): ClimbSetup | null {
  const climbers: HeroState[] = s.roster.filter((h) => h.named && h.climber && !h.hurt).sort((a, b) => b.star - a.star).slice(0, 5);
  if (climbers.length === 0) return null;
  const front = climbers.filter((h) => h.role === 'front');
  const rest = climbers.filter((h) => h.role !== 'front');
  const order = [...front.slice(0, 2), ...rest, ...front.slice(2)];
  const lead = order.slice(0, Math.min(2, order.length));
  const back = order.slice(lead.length);
  const slots = [lead[0]?.id ?? '', lead[1]?.id ?? '', back[0]?.id ?? '', back[1]?.id ?? '', back[2]?.id ?? ''] as ClimbSetup['slots'];
  return { floor: 1, slots, leader: order[0].id, tactic: 'steady', scout: false };
}

describe('the first session, as a report', () => {
  it('sends the best five of a real first session up floor 1 over 200 seeds and prints what happens', () => {
    let climbs = 0;
    let cleared = 0;
    let deaths = 0;
    let size = 0;
    let stars = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const s = firstSession(seed);
      const setup = partyOf(s);
      if (!setup) continue;
      const party = setup.slots.filter((id) => id !== '');
      size += party.length;
      stars += party.reduce((a, id) => a + (castById(id)?.star ?? 0), 0);
      const end = play(s, [{ type: 'enterClimb', setup }, { type: 'climbSkip' }, { type: 'climbConclude' }]);
      const outcome = end.lastResult!.outcome;
      climbs += 1;
      if (outcome.cleared) cleared += 1;
      deaths += outcome.checks.filter((k) => !k.survived).length;
    }
    console.log(`first session, floor 1: ${climbs} climbs, party of ${(size / climbs).toFixed(2)} at ${(stars / size).toFixed(2)} stars, clears ${((100 * cleared) / climbs).toFixed(1)} percent, ${(deaths / climbs).toFixed(2)} deaths a climb`);
    expect(climbs).toBe(SEEDS);
  }, 30_000);
});
