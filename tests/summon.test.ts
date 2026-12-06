import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { bind, isDead, loadGame, newGame, saveGame, step } from '../src/engine/game';
import { COST, PITY_AT, RATES, bedsAt, canPull, poolLeft, pull, pullOnce } from '../src/engine/summon';
import type { Action, GameState } from '../src/engine/types';

/** A game past the first session, with plenty of beds and money. */
function hall(seed = 7): GameState {
  return { ...newGame(seed), phase: 'hall', dormLevel: 14, grit: 1_000_000_000, keystones: 1_000_000_000 };
}

function play(state: GameState, actions: Action[]): GameState {
  return actions.reduce(step, state);
}

describe('the cast', () => {
  it('has the spread the brief asks for', () => {
    const count = (star: number) => CAST.filter((h) => h.star === star).length;
    expect(CAST).toHaveLength(12);
    expect([count(1), count(2), count(3), count(4), count(5)]).toEqual([4, 3, 2, 2, 1]);
    expect(new Set(CAST.map((h) => h.id)).size).toBe(12);
  });

  it('offers exactly three one star tutorial picks', () => {
    const picks = CAST.filter((h) => h.tutorialPick);
    expect(picks).toHaveLength(3);
    expect(picks.every((h) => h.star === 1)).toBe(true);
  });

  it('has adults only', () => {
    expect(CAST.every((h) => h.age >= 20)).toBe(true);
  });
});

describe('rates and prices', () => {
  it('each banner sums to 100', () => {
    for (const banner of ['standard', 'premium'] as const) {
      expect(RATES[banner].reduce((sum, r) => sum + r.percent, 0)).toBe(100);
    }
  });

  it('standard never offers four or five stars, premium never offers one or two', () => {
    expect(RATES.standard.map((r) => r.star)).toEqual([1, 2, 3]);
    expect(RATES.premium.map((r) => r.star)).toEqual([3, 4, 5]);
  });

  it('charges the stated prices', () => {
    expect(COST.standard).toMatchObject({ one: 1000, ten: 9000, currency: 'grit' });
    expect(COST.premium).toMatchObject({ one: 160, ten: 1440, currency: 'keystones' });
  });

  it('rolls close to the stated standard rates', () => {
    const seen: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
    for (let seed = 1; seed <= 3000; seed++) seen[pullOnce(hall(seed), 'standard').result.rolledStar] += 1;
    expect(seen[1] / 3000).toBeGreaterThan(0.55);
    expect(seen[1] / 3000).toBeLessThan(0.65);
    expect(seen[3] / 3000).toBeGreaterThan(0.07);
    expect(seen[3] / 3000).toBeLessThan(0.13);
  });
});

describe('the guarantee', () => {
  it('makes premium pull 80 a five star', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { result, state } = pullOnce({ ...hall(seed), pity: PITY_AT - 1 }, 'premium');
      expect(result.star).toBe(5);
      expect(state.pity).toBe(0);
    }
  });

  it('fires inside a ten pull and cannot be skipped', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const after = pull({ ...hall(seed), pity: PITY_AT - 5 }, 'premium', 10);
      const fiveAt = after.lastSummon.findIndex((r) => r.star === 5);
      expect(fiveAt).toBeGreaterThanOrEqual(0);
      expect(fiveAt).toBeLessThanOrEqual(4);
    }
  });

  it('never fires before pull 80 on its own', () => {
    const { result } = pullOnce({ ...hall(3), pity: 10 }, 'premium');
    expect(result.pityFired).toBe(false);
  });

  it('pauses once no five star is left to give', () => {
    const five = CAST.find((h) => h.star === 5)!;
    const state = { ...hall(5), everOwned: [five.id], pity: PITY_AT - 1 };
    const { result, state: after } = pullOnce(state, 'premium');
    expect(result.star).toBeLessThan(5);
    expect(result.pityFired).toBe(false);
    expect(after.pity).toBe(0);
  });
});

describe('a finite cast', () => {
  it('never hands out an owned named hero again, and never reuses a spare id', () => {
    let state = hall(11);
    const ids: string[] = [];
    for (let i = 0; i < 60; i++) {
      const stepped = pullOnce(state, i % 3 === 0 ? 'premium' : 'standard');
      state = stepped.state;
      ids.push(stepped.result.heroId);
    }
    expect(new Set(ids).size).toBe(ids.length);
    const named = ids.filter((id) => !id.startsWith('spare-'));
    expect(named.length).toBeLessThanOrEqual(12);
    expect(poolLeft(state).length).toBe(12 - named.length);
  });

  it('falls to a lower rarity, and says so, when nobody is left at the one rolled', () => {
    let state = hall(21);
    const results = [];
    for (let i = 0; i < 80; i++) {
      const stepped = pullOnce(state, 'standard');
      state = stepped.state;
      results.push(stepped.result);
    }
    const fell = results.filter((r) => r.star !== r.rolledStar);
    expect(fell.length).toBeGreaterThan(0);
    expect(fell.every((r) => r.fellThrough)).toBe(true);
    expect(results.some((r) => !r.named)).toBe(true);
  });

  it('never calls a dead hero again', () => {
    let state = { ...hall(31), highestFloor: 3 };
    state = pull(state, 'standard', 10);
    const named = state.roster.filter((h) => h.named);
    const host = named[0];
    const donor = named[1];
    state = bind(state, host.id, [donor.id]);
    expect(isDead(state, donor.id)).toBe(true);
    for (let i = 0; i < 40; i++) state = pullOnce(state, i % 2 ? 'premium' : 'standard').state;
    expect(state.roster.some((h) => h.id === donor.id)).toBe(false);
    expect(poolLeft(state).some((h) => h.id === donor.id)).toBe(false);
  });
});

describe('beds and money', () => {
  it('counts beds as the brief says', () => {
    expect([1, 2, 3, 4, 5, 6].map(bedsAt)).toEqual([8, 12, 16, 20, 28, 36]);
  });

  it('refuses a pull with no free beds and spends nothing', () => {
    let state: GameState = { ...newGame(4), phase: 'hall', dormLevel: 1, grit: 100000 };
    state = pull({ ...state, dormLevel: 2 }, 'standard', 10);
    state = { ...state, dormLevel: 1 };
    expect(canPull(state, 'standard', 1)).toBe('no beds');
    expect(pull(state, 'standard', 1)).toBe(state);
  });

  it('refuses a ten pull that would not fit whole', () => {
    const state: GameState = { ...newGame(4), phase: 'hall', dormLevel: 1, grit: 100000 };
    expect(canPull(state, 'standard', 10)).toBe('no beds');
  });

  it('refuses a pull the purse cannot pay for', () => {
    const state: GameState = { ...newGame(4), phase: 'hall', grit: 999, keystones: 159 };
    expect(canPull(state, 'standard', 1)).toBe('not enough grit');
    expect(canPull(state, 'premium', 1)).toBe('not enough keystones');
    expect(pull(state, 'premium', 1)).toBe(state);
  });

  it('charges 9000 for ten and adds ten people', () => {
    const before = { ...hall(9), grit: 10000 };
    const after = pull(before, 'standard', 10);
    expect(after.grit).toBe(1000);
    expect(after.roster).toHaveLength(10);
    expect(after.lastSummon).toHaveLength(10);
  });
});

describe('the first session', () => {
  const opening: Action[] = [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }];

  it('starts with 10000 Grit, 40 Keystones and no four or five star', () => {
    const state = newGame(1);
    expect(state.grit).toBe(10000);
    expect(state.keystones).toBe(40);
    expect(canPull({ ...state, phase: 'hall', dormLevel: 2 }, 'premium', 10)).toBe('not enough keystones');
    expect(canPull({ ...state, phase: 'hall', dormLevel: 2 }, 'premium', 1)).toBe('not enough keystones');
  });

  it('gives the tutorial hero, twelve beds, then the ten, then the offer', () => {
    const state = play(newGame(2), opening);
    expect(state.tutorialHero).toBe('tobin');
    expect(bedsAt(state.dormLevel)).toBe(12);
    expect(state.roster).toHaveLength(11);
    expect(state.grit).toBe(1000);
    expect(state.phase).toBe('offer');
    expect(state.roster.every((h) => h.star <= 3)).toBe(true);
  });

  it('only lets a tutorial pick be picked', () => {
    const state = play(newGame(2), [{ type: 'begin' }, { type: 'pickTutorial', id: 'wenna' }]);
    expect(state.phase).toBe('pickTutorial');
    expect(state.roster).toHaveLength(0);
  });

  it('remembers a refused offer and changes nothing else', () => {
    const before = play(newGame(2), opening);
    const after = step(before, { type: 'answerOffer', accept: false });
    expect(after.phase).toBe('hall');
    expect(after.flags).toContain('session1.refusedBinding');
    expect(after.roster).toHaveLength(11);
    expect(after.ossuary).toHaveLength(0);
  });

  it('remembers an accepted offer: the donor is dead and the host is strained', () => {
    const before = play(newGame(2), opening);
    const after = step(before, { type: 'answerOffer', accept: true });
    expect(after.flags).toContain('session1.acceptedBinding');
    expect(after.ossuary).toHaveLength(1);
    expect(after.ossuary[0].cause).toBe('synthesis');
    expect(after.roster).toHaveLength(10);
    const host = after.roster.find((h) => h.id === 'tobin')!;
    expect(host.fracture).toBe(1);
    expect(host.memory.some((m) => m.includes('is dead'))).toBe(true);
  });

  it('gives one free pull a day and no more', () => {
    const state = play(newGame(2), [...opening, { type: 'answerOffer', accept: false }]);
    const roomy = { ...state, dormLevel: 5 };
    const once = step(roomy, { type: 'dailyPull', today: '2026-12-05' });
    expect(once.roster.length).toBe(roomy.roster.length + 1);
    expect(once.grit).toBe(roomy.grit);
    expect(step(once, { type: 'dailyPull', today: '2026-12-05' })).toBe(once);
    expect(step(once, { type: 'dailyPull', today: '2026-12-06' }).roster.length).toBe(once.roster.length + 1);
  });
});

describe('binding', () => {
  function withPeople(): GameState {
    return pull({ ...hall(41), highestFloor: 3 }, 'standard', 10);
  }

  it('removes the donors for good and records them', () => {
    const state = withPeople();
    const [host, a, b] = state.roster;
    const after = bind(state, host.id, [a.id, b.id]);
    expect(after.roster.some((h) => h.id === a.id || h.id === b.id)).toBe(false);
    expect(after.ossuary.map((d) => d.id)).toEqual([a.id, b.id]);
    expect(after.ossuary.every((d) => d.cause === 'synthesis')).toBe(true);
    expect(after.roster.find((h) => h.id === host.id)!.xp + after.roster.find((h) => h.id === host.id)!.level).toBeGreaterThan(host.xp + host.level);
  });

  it('cannot use the dead as donor or host', () => {
    const state = withPeople();
    const [host, a] = state.roster;
    const after = bind(state, host.id, [a.id]);
    expect(bind(after, host.id, [a.id])).toBe(after);
    expect(bind(after, a.id, [host.id])).toBe(after);
  });

  it('takes one to three donors, never the host itself', () => {
    const state = withPeople();
    const ids = state.roster.map((h) => h.id);
    expect(bind(state, ids[0], [])).toBe(state);
    expect(bind(state, ids[0], [ids[0]])).toBe(state);
    expect(bind(state, ids[0], [ids[1], ids[2], ids[3], ids[4]])).toBe(state);
  });

  it('is sealed until floor 3 is cleared', () => {
    const state = { ...withPeople(), highestFloor: 2 };
    const [host, a] = state.roster;
    expect(step(state, { type: 'bind', hostId: host.id, donorIds: [a.id] })).toBe(state);
  });

  it('costs the people who knew a named donor', () => {
    const state = withPeople();
    const named = state.roster.filter((h) => h.named);
    const after = bind(state, named[0].id, [named[1].id]);
    const witness = after.roster.find((h) => h.id === named[2].id)!;
    expect(witness.morale).toBeLessThan(named[2].morale);
    expect(witness.memory.some((m) => m.includes(named[1].name) && m.includes('is dead'))).toBe(true);
  });
});

describe('saves', () => {
  it('round trips everything a save must hold', () => {
    let state = play(newGame(77), [{ type: 'begin' }, { type: 'pickTutorial', id: 'mave' }, { type: 'pull', banner: 'standard', count: 10 }, { type: 'answerOffer', accept: true }]);
    state = step(state, { type: 'remember', id: 'mave', line: 'The Master asked about home.' });
    state = step(state, { type: 'setFlag', flag: 'floor1.hidden.quarryMark' });
    state = { ...state, pity: 13, tier: 1, buildings: { ...state.buildings, training: 3 } };
    const loaded = loadGame(saveGame(state));
    expect(loaded).toEqual(state);
    expect(loaded!.roster.find((h) => h.id === 'mave')!.memory).toContain('The Master asked about home.');
  });

  it('carries the dice, so play continues the same after a load', () => {
    const state = { ...hall(123), grit: 50000 };
    const straight = pull(pull(state, 'standard', 10), 'standard', 10);
    const half = pull(state, 'standard', 10);
    const resumed = pull(loadGame(saveGame(half))!, 'standard', 10);
    expect(resumed).toEqual(straight);
  });

  it('refuses a save it cannot read', () => {
    expect(loadGame('not json')).toBeNull();
    expect(loadGame('{"version":2}')).toBeNull();
  });
});
