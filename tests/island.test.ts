// Life on the island between climbs: days, rest and idleness, mood, refusals, and the cook's meal.

import { describe, expect, it } from 'vitest';
import { LOW_MOOD, pairKey } from '../src/engine/bonds';
import { TRACK_PLACES, climbRefusal, jobRefusal, loadGame, newGame, saveGame, step } from '../src/engine/game';
import { IDLE_COST, LEFT_DOWN_COST, MEAL_MOOD, REST_CLIMBER, REST_TRAINEE } from '../src/engine/island';
import type { GameState, HeroState, ReportLine } from '../src/engine/types';
import { away, giant, hall, makeHero, play, quickClimb, runClimb, setupOf, wall } from './helpers';

const hero = (state: GameState, id: string) => state.roster.find((h) => h.id === id)!;
const lastReport = (state: GameState) => state.reports[state.reports.length - 1];
const kinds = (state: GameState) => lastReport(state).lines.map((l) => l.kind);
const line = <K extends ReportLine['kind']>(state: GameState, kind: K) => lastReport(state).lines.find((l) => l.kind === kind) as Extract<ReportLine, { kind: K }> | undefined;
/** A named hero with nothing to do but rest. */
const rester = (id: string, extra: Partial<HeroState> = {}) => makeHero(id, 'back', 1, { job: 'rest', ...extra });
const strongFive = () => [giant('ana'), giant('bo'), giant('cy', 'back'), giant('dee', 'back'), giant('eli', 'back')];
const fiveSlots = ['ana', 'bo', 'cy', 'dee', 'eli'];

// ----- the day -------------------------------------------------------------------

describe('the day', () => {
  it('starts at day 1 and only notes the date on the first visit', () => {
    const s0 = hall([rester('ana')], 1);
    expect(s0.day).toBe(1);
    expect(s0.lastSeenDate).toBeNull();
    const s1 = step(s0, { type: 'returnTo', today: '2030-03-10' });
    expect(s1.lastSeenDate).toBe('2030-03-10');
    expect(s1.day).toBe(1);
    expect(s1.reports).toEqual([]);
    expect(hero(s1, 'ana').morale).toBe(70);
  });

  it('turns one day for a later date, however much later, and nothing for the same one', () => {
    const s1 = step(hall([rester('ana')], 1), { type: 'returnTo', today: '2030-03-10' });
    expect(step(s1, { type: 'returnTo', today: '2030-03-10' })).toBe(s1);
    const s2 = step(s1, { type: 'returnTo', today: '2030-04-25' });
    expect(s2.day).toBe(2);
    expect(s2.lastSeenDate).toBe('2030-04-25');
    expect(hero(s2, 'ana').morale).toBe(70 + REST_CLIMBER);
    expect(step(s2, { type: 'returnTo', today: '2030-04-25' })).toBe(s2);
  });

  it('follows a clock that has gone back, without turning a day, so one wrong date cannot stop time for good', () => {
    // The phone once said 2099. Without this rule no real date would turn a day until then.
    const wrong = play(hall([rester('ana')], 1), [{ type: 'returnTo', today: '2030-03-10' }, { type: 'returnTo', today: '2099-01-01' }]);
    expect(wrong.day).toBe(2);
    const fixed = step(wrong, { type: 'returnTo', today: '2030-03-11' });
    // Kill line: if returnTo ignored an earlier date, lastSeenDate would stay in 2099 and the day below would never turn.
    expect(fixed.day).toBe(2);
    expect(fixed.lastSeenDate).toBe('2030-03-11');
    expect(fixed.roster).toBe(wrong.roster);
    expect(fixed.reports).toBe(wrong.reports);
    expect(step(fixed, { type: 'returnTo', today: '2030-03-12' }).day).toBe(3);
  });

  it('does not turn outside the Hall, during a climb, or for a date that is not a date', () => {
    const title = newGame(1);
    expect(step(title, { type: 'returnTo', today: '2030-03-10' })).toBe(title);
    const s1 = step(hall([wall('ana')], 1), { type: 'returnTo', today: '2030-03-10' });
    for (const bad of ['', 'tomorrow', '2030-3-11', '11/03/2030', '2030-03-11T00:00']) expect(step(s1, { type: 'returnTo', today: bad })).toBe(s1);
    const climbing = step(s1, { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') });
    const during = step(climbing, { type: 'returnTo', today: '2030-03-11' });
    expect(during).toBe(climbing);
    expect(during.lastSeenDate).toBe('2030-03-10');
  });

  it('turns on the first clear of a floor, and on nothing else a climb can do', () => {
    const s0 = hall([...strongFive(), rester('home')], 4);
    const won = runClimb(s0, setupOf(1, fiveSlots, 'ana'));
    expect(won.lastResult!.outcome.firstClear).toBe(true);
    expect(won.day).toBe(2);
    expect(lastReport(won)).toMatchObject({ day: 2, cause: 'clear' });
    expect(hero(won, 'home').morale).toBe(70 + REST_CLIMBER);

    // Clearing the same floor again is not a new day.
    const again = runClimb(step(won, { type: 'clearResult' }), setupOf(1, fiveSlots, 'ana'));
    expect(again.lastResult!.outcome.cleared).toBe(true);
    expect(again.day).toBe(2);
    expect(hero(again, 'home').morale).toBe(70 + REST_CLIMBER);

    // Nor is being called home, a scout run that comes back, or a floor that beats the party.
    expect(quickClimb(s0, setupOf(1, fiveSlots, 'ana')).day).toBe(1);
    const scouts = runClimb(hall([wall('ana'), wall('bo'), rester('home')], 4), setupOf(1, ['ana', 'bo'], 'ana', { scout: true }));
    expect(scouts.lastResult!.outcome.retreated).toBe(true);
    expect(scouts.day).toBe(1);
    const lost = runClimb(hall([makeHero('ana', 'front'), rester('home')], 3), setupOf(1, ['ana'], 'ana'));
    expect(lost.lastResult!.outcome.cleared).toBe(false);
    expect(lost.day).toBe(1);
    expect(hero(lost, 'home').morale).toBe(70);
  });
});

// ----- rest, idleness and being left down -----------------------------------------

describe('a day on the island', () => {
  it('rests those told to rest, and costs those with nothing to do', () => {
    const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false, morale: 50 });
    const s = away(hall([rester('climber'), rester('trainee', { climber: false }), makeHero('idle', 'back'), spare], 1));
    expect(hero(s, 'climber').morale).toBe(70 + REST_CLIMBER);
    expect(hero(s, 'trainee').morale).toBe(70 + REST_TRAINEE);
    expect(hero(s, 'idle').morale).toBe(70 - IDLE_COST);
    expect(hero(s, 'spare-0001').morale).toBe(50);
    expect([REST_CLIMBER, REST_TRAINEE, IDLE_COST]).toEqual([8, 4, 2]);
    expect(line(s, 'rested')!.ids).toEqual(['climber', 'trainee']);
    expect(line(s, 'idle')!.ids).toEqual(['idle']);
  });

  it('keeps mood between 0 and 100', () => {
    const s = away(hall([rester('high', { morale: 97 }), makeHero('low', 'back', 1, { morale: 1 })], 1));
    expect(hero(s, 'high').morale).toBe(100);
    expect(hero(s, 'low').morale).toBe(0);
  });

  it('gives no rest and no idleness to those who climbed that day', () => {
    const five = strongFive().map((h) => ({ ...h, job: 'rest' as const }));
    const won = runClimb(hall(five, 4), setupOf(1, fiveSlots, 'ana'));
    // A clean clear gives 5, and the best of them 5 more. No rest on top.
    for (const h of won.roster) expect([75, 80]).toContain(h.morale);
    expect(line(won, 'rested')).toBeUndefined();
    // They are free to rest the day after.
    const next = away(step(won, { type: 'clearResult' }));
    expect(line(next, 'rested')!.ids).toHaveLength(5);
  });

  it('costs a trained trainee who is still a trainee', () => {
    expect(LEFT_DOWN_COST).toBe(2);
    const roster = [
      rester('trained', { climber: false, skillRanks: { some_skill: 2 } }),
      rester('green', { climber: false, skillRanks: { some_skill: 1 } }),
      rester('climber', { skillRanks: { some_skill: 3 } }),
    ];
    const s = away(hall(roster, 1));
    expect(hero(s, 'trained').morale).toBe(70 + REST_TRAINEE - LEFT_DOWN_COST);
    expect(hero(s, 'green').morale).toBe(70 + REST_TRAINEE);
    expect(hero(s, 'climber').morale).toBe(70 + REST_CLIMBER);
    expect(line(s, 'leftDown')!.ids).toEqual(['trained']);
  });
});

// ----- low mood ------------------------------------------------------------------

describe('a hero in low mood', () => {
  it('will not go up once their mood falls under the line', () => {
    expect(LOW_MOOD).toBe(20);
    // Being moved back to the trainees costs 10. From 25 that crosses the line.
    const s0 = hall([makeHero('ana', 'front', 1, { morale: 25 }), wall('bo')], 1);
    const s1 = step(s0, { type: 'setClimber', id: 'ana', climber: false });
    expect(hero(s1, 'ana').morale).toBe(15);
    expect(hero(s1, 'ana').refusing).toEqual([{ why: 'low' }]);
    const back = step(s1, { type: 'setClimber', id: 'ana', climber: true });
    expect(climbRefusal(back, setupOf(1, ['ana'], 'ana'))).toBe('Ana is worn down and will not go up.');
    expect(step(back, { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') })).toBe(back);
    // Nobody is put in her place: a party that names her is refused whole.
    expect(climbRefusal(back, setupOf(1, ['bo', 'ana'], 'bo'))).toBe('Ana is worn down and will not go up.');
  });

  it('refuses once for a fall, not once for each blow, and not at exactly the line', () => {
    const twice = play(hall([makeHero('ana', 'front', 1, { morale: 25 })], 1), [
      { type: 'setClimber', id: 'ana', climber: false },
      { type: 'setClimber', id: 'ana', climber: true },
      { type: 'setClimber', id: 'ana', climber: false },
    ]);
    expect(hero(twice, 'ana').morale).toBe(5);
    expect(hero(twice, 'ana').refusing).toEqual([{ why: 'low' }]);
    const edge = step(hall([makeHero('ana', 'front', 1, { morale: 30 })], 1), { type: 'setClimber', id: 'ana', climber: false });
    expect(hero(edge, 'ana').morale).toBe(20);
    expect(hero(edge, 'ana').refusing).toEqual([]);
  });

  it('is not talked round by a throwaway climb, only by a day', () => {
    const low = step(hall([makeHero('ana', 'front', 1, { morale: 25, job: 'rest' }), wall('bo')], 1), { type: 'setClimber', id: 'ana', climber: false });
    const up = step(low, { type: 'setClimber', id: 'ana', climber: true });
    // A quick climb and a scout run by someone else change nothing for her.
    const after = runClimb(quickClimb(up, setupOf(1, ['bo'], 'bo')), setupOf(1, ['bo'], 'bo', { scout: true }));
    expect(hero(after, 'ana').refusing).toEqual([{ why: 'low' }]);
    // One day of rest takes her from 15 to 23. The refusal is spent and no new one comes.
    const rested = away(step(after, { type: 'clearResult' }));
    expect(hero(rested, 'ana').morale).toBe(23);
    expect(hero(rested, 'ana').refusing).toEqual([]);
    expect(climbRefusal(rested, setupOf(1, ['ana'], 'ana'))).toBeNull();
  });

  it('keeps refusing, day after day, for as long as the mood stays under the line', () => {
    // Left with no job at 6, she loses 2 a day and never gets over the line.
    let s = hall([makeHero('ana', 'front', 1, { morale: 6 }), wall('bo')], 1);
    expect(hero(s, 'ana').refusing).toEqual([]);
    for (let day = 0; day < 3; day++) {
      s = away(s);
      expect(hero(s, 'ana').refusing).toEqual([{ why: 'low' }]);
    }
    expect(hero(s, 'ana').morale).toBe(0);
    expect(line(s, 'refusing')!.ids).toEqual(['ana']);
  });

  it('never counts spare hands', () => {
    const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false, morale: 5 });
    const s = away(hall([wall('ana'), spare], 1));
    expect(hero(s, 'spare-0001').refusing).toEqual([]);
    expect(climbRefusal(s, setupOf(1, ['ana', 'spare-0001'], 'ana'))).toBeNull();
  });
});

// ----- grief ---------------------------------------------------------------------

describe('grief', () => {
  /** Ana goes up floor 1 alone and dies. Bo had cleared a floor with her. Cy had not. */
  function afterAnaDies(): GameState {
    for (let seed = 1; seed < 300; seed++) {
      const roster = [makeHero('ana', 'front'), rester('bo'), rester('cy')];
      const told = runClimb(hall(roster, seed, { pairBonds: { [pairKey('ana', 'bo')]: 1 } }), setupOf(1, ['ana'], 'ana'));
      if (told.ossuary.length === 1) return step(told, { type: 'clearResult' });
    }
    throw new Error('no seed kills Ana');
  }

  it('keeps everyone tied to the dead from going up, until a day has turned', () => {
    const s = afterAnaDies();
    expect(hero(s, 'bo').refusing).toEqual([{ why: 'grief', over: 'Ana' }]);
    expect(hero(s, 'cy').refusing).toEqual([]);
    expect(climbRefusal(s, setupOf(1, ['bo'], 'bo'))).toBe('Bo will not go up. Ana is dead.');
    // Cy going up and coming straight back does not spend it.
    const later = quickClimb({ ...s, roster: s.roster.map((h) => (h.id === 'cy' ? { ...h, stats: wall('x').stats } : h)) }, setupOf(1, ['cy'], 'cy'));
    expect(hero(later, 'bo').refusing).toEqual([{ why: 'grief', over: 'Ana' }]);
    expect(hero(away(later), 'bo').refusing).toEqual([]);
  });

  it('comes from an old tie as well as from a floor cleared together', () => {
    // In the cast, Vida is tied to Kit from before the Plinth. Kit is not tied to Vida.
    const afterBinding = (dead: 'kit' | 'vida') => {
      const roster = [makeHero('vida', 'scout', 1, { job: 'rest' }), makeHero('kit', 'back', 2, { job: 'rest' }), wall('host')];
      return step(hall(roster, 2, { highestFloor: 3 }), { type: 'bind', hostId: 'host', donorIds: [dead] });
    };
    expect(hero(afterBinding('kit'), 'vida').refusing).toEqual([{ why: 'grief', over: 'Kit' }]);
    // A witness loses 10. One tied to the dead loses 10 more.
    expect(hero(afterBinding('kit'), 'vida').morale).toBe(50);
    expect(hero(afterBinding('vida'), 'kit').refusing).toEqual([]);
    expect(hero(afterBinding('vida'), 'kit').morale).toBe(60);
  });

  it('holds one grief at a time: a second death adds a name, not a second day', () => {
    const roster = [makeHero('ana', 'front'), makeHero('dee', 'front'), rester('bo', { morale: 100 }), wall('host')];
    const s0 = hall(roster, 4, { highestFloor: 3, pairBonds: { [pairKey('ana', 'bo')]: 2, [pairKey('bo', 'dee')]: 1 } });
    const one = step(s0, { type: 'bind', hostId: 'host', donorIds: ['ana'] });
    expect(hero(one, 'bo').refusing).toEqual([{ why: 'grief', over: 'Ana' }]);
    const two = step(one, { type: 'bind', hostId: 'host', donorIds: ['dee'] });
    expect(hero(two, 'bo').refusing).toEqual([{ why: 'grief', over: 'Ana and Dee' }]);
    expect(climbRefusal(two, setupOf(4, ['bo'], 'bo'))).toBe('Bo will not go up. Ana and Dee are dead.');
    expect(hero(away(two), 'bo').refusing).toEqual([]);
  });

  it('stacks with low mood: the grief is spent by a day, and the low mood lasts as long as the mood is low', () => {
    // Bo is tied to Ana and already near the line. Ana is bound into the host.
    const roster = [makeHero('ana', 'front'), rester('bo', { morale: 35 }), wall('host')];
    const s1 = step(hall(roster, 4, { highestFloor: 3, pairBonds: { [pairKey('ana', 'bo')]: 2 } }), { type: 'bind', hostId: 'host', donorIds: ['ana'] });
    expect(hero(s1, 'bo').morale).toBe(15);
    expect(hero(s1, 'bo').refusing).toEqual([{ why: 'grief', over: 'Ana' }, { why: 'low' }]);
    // Day one spends the grief. Rest takes Bo to 23, which is over the line, so the low one goes with it.
    const d1 = away(s1);
    expect(hero(d1, 'bo').morale).toBe(23);
    // Kill line: a refusal for low mood must never outlive the low mood, or the screen's "once Mood is 20 or more" is a lie.
    expect(hero(d1, 'bo').refusing).toEqual([]);

    // The same binding with Bo as a trainee: he rests worse, so he is still under the line and the low one stays.
    const slow = [makeHero('ana', 'front'), rester('bo', { morale: 35, climber: false }), wall('host')];
    const t1 = step(hall(slow, 4, { highestFloor: 3, pairBonds: { [pairKey('ana', 'bo')]: 2 } }), { type: 'bind', hostId: 'host', donorIds: ['ana'] });
    const t2 = away(t1);
    expect(hero(t2, 'bo').morale).toBe(19);
    expect(hero(t2, 'bo').refusing).toEqual([{ why: 'low' }]);
    expect(hero(away(t2), 'bo').refusing).toEqual([]);
  });

  it('is not spent by the same clear that caused it', () => {
    // Strong climbers and one weak friend clear floor 1 for the first time. If the friend dies, the day
    // that turns with the clear must not spend the grief it has just caused.
    let found = false;
    for (let seed = 1; seed < 400 && !found; seed++) {
      const weak = makeHero('weak', 'front', 1, { stats: { strength: 1, intelligence: 1, stamina: 1, agility: 1 } });
      // The friend at home is the lowest in the Hall, so the day's one complaint is theirs.
      const s0 = hall([giant('ana'), weak, giant('cy', 'back'), rester('home', { morale: 30 })], seed, { pairBonds: { [pairKey('home', 'weak')]: 1 } });
      const told = runClimb(s0, setupOf(1, ['ana', 'weak', 'cy'], 'ana'));
      if (!told.lastResult!.outcome.firstClear || told.ossuary.length !== 1) continue;
      found = true;
      expect(told.day).toBe(2);
      expect(hero(told, 'home').refusing).toEqual([{ why: 'grief', over: 'Weak' }]);
      expect(line(told, 'refusing')!.ids).toContain('home');
      // Kill line: the one at home was not in the party, so only their grief can make this a complaint about a death.
      expect(lastReport(told).complaint).toEqual({ id: 'home', about: 'death', other: 'Weak' });
    }
    expect(found).toBe(true);
  });

  it('does not come from the death of a spare hand', () => {
    const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false, name: 'Odo the carter' });
    const s0 = hall([wall('host'), rester('bo'), spare], 4, { highestFloor: 3, pairBonds: { [pairKey('bo', 'spare-0001')]: 3 } });
    const s1 = step(s0, { type: 'bind', hostId: 'host', donorIds: ['spare-0001'] });
    expect(s1.ossuary).toHaveLength(1);
    expect(hero(s1, 'bo').refusing).toEqual([]);
    expect(hero(s1, 'bo').morale).toBe(70);
  });
});

// ----- a save can never freeze ----------------------------------------------------

describe('when nobody can lead', () => {
  it('one day away frees everyone, so the game can go on', () => {
    // Both named heroes are far under the line with nothing to do: each would refuse again every day.
    const stuck = hall([
      makeHero('ana', 'front', 1, { morale: 2, refusing: [{ why: 'grief', over: 'Someone' }, { why: 'low' }] }),
      makeHero('bo', 'back', 1, { morale: 2, refusing: [{ why: 'low' }] }),
    ], 1);
    expect(climbRefusal(stuck, setupOf(1, ['ana'], 'ana'))).not.toBeNull();
    const freed = away(stuck);
    expect(freed.roster.map((h) => h.refusing)).toEqual([[], []]);
    expect(climbRefusal(freed, setupOf(1, ['ana'], 'ana'))).toBeNull();
  });

  it('does not free anyone while someone else could lead', () => {
    const s = away(hall([makeHero('ana', 'front', 1, { morale: 2, refusing: [{ why: 'low' }] }), wall('bo')], 1));
    expect(hero(s, 'ana').refusing).toEqual([{ why: 'low' }]);
  });

  it('does not free anyone on the day of a first clear', () => {
    const roster = [giant('ana'), makeHero('bo', 'back', 1, { morale: 2, refusing: [{ why: 'low' }] })];
    const won = runClimb(hall(roster, 4), setupOf(1, ['ana'], 'ana'));
    expect(won.day).toBe(2);
    expect(hero(won, 'bo').refusing).toEqual([{ why: 'low' }]);
  });
});

// ----- small costs ----------------------------------------------------------------

describe('small costs', () => {
  it('moving a climber back to the trainees costs 10, and moving up costs nothing', () => {
    const down = step(hall([makeHero('ana', 'front')], 1), { type: 'setClimber', id: 'ana', climber: false });
    expect(hero(down, 'ana').morale).toBe(60);
    expect(hero(step(down, { type: 'setClimber', id: 'ana', climber: true }), 'ana').morale).toBe(60);
  });

  it('being called home costs 5, a scout coming home by plan costs nothing, and running out of time costs 5', () => {
    const called = quickClimb(hall([wall('ana'), wall('bo')], 3), setupOf(1, ['ana', 'bo'], 'ana'));
    expect(called.roster.map((h) => h.morale)).toEqual([65, 65]);

    const scouts = runClimb(hall([wall('ana'), wall('bo')], 3), setupOf(1, ['ana', 'bo'], 'ana', { scout: true }));
    expect(scouts.lastResult!.outcome).toMatchObject({ retreated: true, calledBack: false, outOfTime: false });
    expect(scouts.roster.map((h) => h.morale)).toEqual([70, 70]);

    // A hero who cannot be hurt and cannot hurt stays until round 30 and has to fall back.
    const late = runClimb(hall([wall('ana')], 3), setupOf(1, ['ana'], 'ana'));
    expect(late.lastResult!.outcome).toMatchObject({ cleared: false, retreated: false, calledBack: false, outOfTime: true });
    expect(hero(late, 'ana').morale).toBe(65);
  });
});

// ----- jobs ----------------------------------------------------------------------

describe('jobs', () => {
  const crew = () => ['a', 'b', 'c', 'd', 'e'].map((x) => makeHero('h' + x, 'front'));
  const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false });

  it('opens the track after floor 2 and the dining hall after floor 4, and rest at once', () => {
    const s = hall(crew(), 1, { highestFloor: 1 });
    expect(jobRefusal(s, 'ha', 'rest')).toBeNull();
    expect(jobRefusal(s, 'ha', 'none')).toBeNull();
    expect(jobRefusal(s, 'ha', 'training')).toBe('The training track opens after floor 2.');
    expect(step(s, { type: 'setJob', id: 'ha', job: 'training' })).toBe(s);
    expect(jobRefusal({ ...s, highestFloor: 2 }, 'ha', 'training')).toBeNull();
    expect(jobRefusal({ ...s, highestFloor: 3 }, 'ha', 'cook')).toBe('The dining hall opens after floor 4.');
    expect(jobRefusal({ ...s, highestFloor: 4 }, 'ha', 'cook')).toBeNull();
  });

  it('has three places at the track', () => {
    expect(TRACK_PLACES).toBe(3);
    let s = hall(crew(), 1, { highestFloor: 2 });
    for (const id of ['ha', 'hb', 'hc']) s = step(s, { type: 'setJob', id, job: 'training' });
    expect(s.roster.filter((h) => h.job === 'training').map((h) => h.id)).toEqual(['ha', 'hb', 'hc']);
    expect(jobRefusal(s, 'hd', 'training')).toBe('The track has 3 places and all are taken.');
    expect(step(s, { type: 'setJob', id: 'hd', job: 'training' })).toBe(s);
    // Someone already there can still be told to push, or to ease off.
    const pushed = step(s, { type: 'setJob', id: 'ha', job: 'training', push: true });
    expect(hero(pushed, 'ha').push).toBe(true);
    expect(hero(step(pushed, { type: 'setJob', id: 'ha', job: 'training', push: false }), 'ha').push).toBe(false);
    // A place comes free when someone leaves, and leaving ends the push.
    const left = step(pushed, { type: 'setJob', id: 'ha', job: 'rest' });
    expect(hero(left, 'ha')).toMatchObject({ job: 'rest', push: false });
    expect(hero(step(left, { type: 'setJob', id: 'hd', job: 'training' }), 'hd').job).toBe('training');
  });

  it('keeps one cook, and keeps the cook off the Prop', () => {
    const s1 = step(hall(crew(), 1, { highestFloor: 4 }), { type: 'setJob', id: 'ha', job: 'cook' });
    expect(hero(s1, 'ha').job).toBe('cook');
    expect(climbRefusal(s1, setupOf(5, ['ha', 'hb'], 'hb'))).toBe('Ha is the cook and stays on the Plinth.');
    expect(step(s1, { type: 'enterClimb', setup: setupOf(5, ['ha', 'hb'], 'hb') })).toBe(s1);
    // A new cook takes the place of the old one.
    const s2 = step(s1, { type: 'setJob', id: 'hb', job: 'cook' });
    expect(s2.roster.filter((h) => h.job === 'cook').map((h) => h.id)).toEqual(['hb']);
    expect(hero(s2, 'ha').job).toBe('none');
    expect(climbRefusal(s2, setupOf(5, ['ha'], 'ha'))).toBeNull();
  });

  it('gives no job to a spare hand, and changes nothing while a climb is under way', () => {
    const s = hall([...crew(), spare], 1, { highestFloor: 4 });
    expect(jobRefusal(s, 'spare-0001', 'rest')).toBe('A spare hand holds no job.');
    expect(step(s, { type: 'setJob', id: 'spare-0001', job: 'rest' })).toBe(s);
    expect(step(s, { type: 'setJob', id: 'nobody', job: 'rest' })).toBe(s);
    const climbing = step(s, { type: 'enterClimb', setup: setupOf(5, ['ha'], 'ha') });
    expect(climbing.climb).not.toBeNull();
    expect(step(climbing, { type: 'setJob', id: 'hb', job: 'rest' })).toBe(climbing);
    expect(step(climbing, { type: 'restTheIdle' })).toBe(climbing);
  });

  it('sends everyone with nothing to do to rest in one go', () => {
    const roster = [...crew(), spare].map((h) => (h.id === 'ha' ? { ...h, job: 'training' as const } : h));
    const s = step(hall(roster, 1, { highestFloor: 2 }), { type: 'restTheIdle' });
    expect(s.roster.map((h) => h.job)).toEqual(['training', 'rest', 'rest', 'rest', 'rest', 'none']);
    // With nobody idle it changes nothing.
    expect(step(s, { type: 'restTheIdle' })).toBe(s);
  });
});

// ----- the cook's meal -------------------------------------------------------------

describe('the meal', () => {
  const kitchen = () => {
    const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false, morale: 50 });
    const roster = [wall('ana'), wall('bo'), rester('cook'), spare];
    return step(hall(roster, 2, { highestFloor: 4 }), { type: 'setJob', id: 'cook', job: 'cook' });
  };

  it('is made when a day turns with a cook in the kitchen', () => {
    const s0 = kitchen();
    expect(s0.meal).toBe(false);
    const s1 = away(s0);
    expect(s1.meal).toBe(true);
    expect(kinds(s1)).toContain('meal');
    // No cook, no meal.
    expect(away(hall([wall('ana')], 2)).meal).toBe(false);
  });

  it('goes to the named climbers in the next party and is gone, even if they turn straight back', () => {
    expect(MEAL_MOOD).toBe(5);
    const fed = step(away(kitchen()), { type: 'enterClimb', setup: setupOf(5, ['ana', 'spare-0001'], 'ana') });
    expect(fed.meal).toBe(false);
    // Ana had no job, so the day cost her 2 before the meal gave her 5.
    expect(hero(fed, 'ana').morale).toBe(70 - IDLE_COST + MEAL_MOOD);
    expect(hero(fed, 'spare-0001').morale).toBe(50);
    expect(hero(fed, 'bo').morale).toBe(70 - IDLE_COST);
    const home = play(fed, [{ type: 'climbRound' }, { type: 'climbRound', order: { type: 'retreat' } }, { type: 'climbConclude' }]);
    expect(home.lastResult!.ate).toBe(true);
    expect(home.meal).toBe(false);
    // The next party gets nothing: there is one meal a day.
    const second = step(step(home, { type: 'clearResult' }), { type: 'enterClimb', setup: setupOf(5, ['bo'], 'bo') });
    expect(hero(second, 'bo').morale).toBe(70 - IDLE_COST);
    expect(play(second, [{ type: 'climbSkip' }, { type: 'climbConclude' }]).lastResult!.ate).toBe(false);
  });

  it('is thrown away if the cook is changed or leaves the kitchen', () => {
    const ready = away(kitchen());
    expect(step(ready, { type: 'setJob', id: 'cook', job: 'rest' }).meal).toBe(false);
    expect(step(ready, { type: 'setJob', id: 'bo', job: 'cook' }).meal).toBe(false);
    // Another hero changing jobs does not touch it.
    expect(step(ready, { type: 'setJob', id: 'bo', job: 'rest' }).meal).toBe(true);
  });
});

// ----- the hall report --------------------------------------------------------------

describe('the hall report', () => {
  it('says which places opened with the floor just cleared', () => {
    const opened = (floor: number) => {
      const won = runClimb(hall(strongFive(), 4, { highestFloor: floor - 1 }), setupOf(floor, fiveSlots, 'ana'));
      expect(won.lastResult!.outcome.firstClear).toBe(true);
      return lastReport(won).lines.filter((l) => l.kind === 'opened');
    };
    expect(opened(1)).toEqual([]);
    expect(opened(2)).toEqual([{ kind: 'opened', place: 'track' }]);
    expect(opened(3)).toEqual([{ kind: 'opened', place: 'binding' }]);
    expect(opened(4)).toEqual([{ kind: 'opened', place: 'dining' }]);
    expect(opened(5)).toEqual([]);
  });

  it('always carries one complaint, from whoever is lowest, about what they mind most', () => {
    const idle = away(hall([rester('ana'), makeHero('bo', 'back', 1, { morale: 40 })], 1));
    expect(lastReport(idle).complaint).toEqual({ id: 'bo', about: 'idle' });
    // With everyone resting and content, the lowest still has the beds to mind.
    const fine = away(hall([rester('ana', { morale: 90 }), rester('bo', { morale: 80 })], 1));
    expect(lastReport(fine).complaint).toEqual({ id: 'bo', about: 'beds' });
    // With nobody named alive there is nobody to complain.
    const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false });
    expect(lastReport(away(hall([spare], 1))).complaint).toBeNull();
  });

  it('keeps the last five unread, oldest first, until they are read', () => {
    let s = away(hall([rester('ana')], 1), 7);
    expect(s.reports.map((r) => r.day)).toEqual([4, 5, 6, 7, 8]);
    expect(s.reports.every((r) => r.cause === 'away')).toBe(true);
    s = step(s, { type: 'readReports' });
    expect(s.reports).toEqual([]);
    expect(step(s, { type: 'readReports' })).toBe(s);
  });
});

// ----- older saves, and the daily summon ----------------------------------------------

describe('saves and dates', () => {
  it('hides a low star\'s free skills again, brings it up to three stars, and shows a high star all of theirs, once', () => {
    const before = hall([
      makeHero('tobin', 'front', 1, { skillRanks: { tobin_set_wedge: 1 } }),
      makeHero('kit', 'back', 2, { skillRanks: { kit_dark_shot: 2 } }),
      makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 3, fergus_next_watch: 1 } }),
      makeHero('spare-0001', 'front', 1, { named: false, climber: false }),
    ], 3);
    // A save from before this pack has none of the new fields.
    const old = JSON.parse(saveGame(before));
    for (const key of ['day', 'lastSeenDate', 'meal', 'reports']) delete old[key];
    for (const h of old.roster) for (const key of ['inherited', 'skillProgress', 'hurt', 'climbed', 'refusing', 'push']) delete h[key];
    const loaded = loadGame(JSON.stringify(old))!;
    expect(loaded).toMatchObject({ day: 1, lastSeenDate: null, meal: false, reports: [] });
    expect(hero(loaded, 'tobin')).toMatchObject({ skillRanks: {}, inherited: [], skillProgress: {}, hurt: false, climbed: false, refusing: [], push: false });
    expect(hero(loaded, 'tobin')).toMatchObject({ star: 3, birthStar: 3 });
    // A rank that was earned is kept, and a skill with no first use line is shown once Kit is a three star.
    expect(hero(loaded, 'kit').skillRanks).toEqual({ kit_dark_shot: 2, kit_spring_hand: 1 });
    expect(hero(loaded, 'spare-0001')).toMatchObject({ star: 1, birthStar: 1, skillRanks: {} });
    // The exclusive that older saves left out is shown now. Ranks already held are kept.
    expect(hero(loaded, 'fergus').skillRanks).toEqual({ fergus_gate_shove: 3, fergus_next_watch: 1, fergus_hold_the_door: 1 });
    // A save that already has the new fields is left as it is.
    const shown = { ...loaded, roster: loaded.roster.map((h) => (h.id === 'tobin' ? { ...h, skillRanks: { tobin_set_wedge: 1 } } : h)) };
    expect(hero(loadGame(saveGame(shown))!, 'tobin').skillRanks).toEqual({ tobin_set_wedge: 1 });
  });

  it('gives the free daily summon only for a later date', () => {
    const s0 = { ...hall([wall('ana')], 5), dormLevel: 3 };
    const s1 = step(s0, { type: 'dailyPull', today: '2030-03-10' });
    expect(s1.roster).toHaveLength(2);
    expect(step(s1, { type: 'dailyPull', today: '2030-03-10' })).toBe(s1);
    expect(step(s1, { type: 'dailyPull', today: '2030-03-09' })).toBe(s1);
    expect(step(s1, { type: 'dailyPull', today: 'soon' })).toBe(s1);
    const s2 = step(s1, { type: 'dailyPull', today: '2030-03-11' });
    expect(s2.roster).toHaveLength(3);
    // Winding the clock back gives nothing.
    expect(step(s2, { type: 'dailyPull', today: '2030-03-10' })).toBe(s2);
  });
});
