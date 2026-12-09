// Rules that a second review found by playing: the clock, damaged saves, the day a clear began, and mood from repeats.

import { describe, expect, it } from 'vitest';
import { LOW_MOOD } from '../src/engine/bonds';
import { climbRefusal, loadGame, saveGame, step } from '../src/engine/game';
import type { GameState, HeroState } from '../src/engine/types';
import { away, giant, hall, makeHero, play, runClimb, setupOf, wall } from './helpers';

const hero = (state: GameState, id: string) => state.roster.find((h) => h.id === id)!;
/** Every named hero is born at three stars or more, so a save test uses one: a load then has nobody to bring up. */
const three = (h: HeroState): HeroState => ({ ...h, star: 3, birthStar: 3 });
const rester = (id: string, extra: Partial<HeroState> = {}) => makeHero(id, 'back', 1, { job: 'rest', ...extra });

// ----- low mood follows the mood ---------------------------------------------------

describe('a refusal for low mood', () => {
  it('lasts exactly as long as the mood is under the line when a day turns', () => {
    // A climber rests back 8 a day. From 5: 13, then 21.
    let s = hall([rester('ana', { morale: 5, refusing: [{ why: 'low' }] }), wall('bo')], 1);
    s = away(s);
    expect(hero(s, 'ana').morale).toBe(13);
    expect(hero(s, 'ana').refusing).toEqual([{ why: 'low' }]);
    expect(climbRefusal(s, setupOf(1, ['ana'], 'ana'))).toBe('Ana is worn down and will not go up.');
    s = away(s);
    expect(hero(s, 'ana').morale).toBe(21);
    expect(hero(s, 'ana').refusing).toEqual([]);
    expect(climbRefusal(s, setupOf(1, ['ana'], 'ana'))).toBeNull();
  });

  it('never stands on a day that ends with the mood at the line or over it', () => {
    // Kill line: if passDay only added low refusals and never took one away, Ana would refuse at 27.
    const s = away(hall([rester('ana', { morale: LOW_MOOD - 1, refusing: [{ why: 'low' }] }), wall('bo')], 1));
    expect(hero(s, 'ana').morale).toBe(LOW_MOOD + 7);
    expect(hero(s, 'ana').refusing).toEqual([]);
  });

  it('speaks after a grief, whichever came first, and is still said', () => {
    const s = hall([makeHero('ana', 'front', 1, { morale: 5, refusing: [{ why: 'low' }, { why: 'grief', over: 'Cy' }] }), wall('bo')], 1);
    // Kill line: a day ends the grief but not the low mood, so a reason that named only the grief would promise too much.
    expect(climbRefusal(s, setupOf(1, ['ana'], 'ana'))).toBe('Ana will not go up. Cy is dead. Ana is worn down as well.');
    const griefOnly = hall([makeHero('ana', 'front', 1, { refusing: [{ why: 'grief', over: 'Cy' }] }), wall('bo')], 1);
    expect(climbRefusal(griefOnly, setupOf(1, ['ana'], 'ana'))).toBe('Ana will not go up. Cy is dead.');
  });
});

// ----- the free summon and a wrong clock -------------------------------------------

describe('the free daily summon and a clock that goes back', () => {
  const roomy = () => hall([wall('ana')], 5, { dormLevel: 4 });

  it('waits for the day after, so that one wrong date cannot lock it for good', () => {
    // The phone said 2099 for a day, and the free summon was taken then.
    let s = play(roomy(), [{ type: 'returnTo', today: '2099-01-01' }, { type: 'dailyPull', today: '2099-01-01' }]);
    expect(s.lastDailyPull).toBe('2099-01-01');
    // The clock is put right. Kill line: without the rule in returnTo, no free summon would come until 2099.
    s = step(s, { type: 'returnTo', today: '2026-12-05' });
    expect(s.lastDailyPull).toBe('2026-12-05');
    // None on the day the clock went back.
    expect(step(s, { type: 'dailyPull', today: '2026-12-05' })).toBe(s);
    const next = step(s, { type: 'dailyPull', today: '2026-12-06' });
    expect(next.roster.length).toBe(s.roster.length + 1);
  });

  it('leaves the summon date alone when it is not ahead of the clock', () => {
    let s = play(roomy(), [{ type: 'returnTo', today: '2026-12-10' }, { type: 'dailyPull', today: '2026-12-10' }, { type: 'returnTo', today: '2026-12-20' }]);
    s = step(s, { type: 'returnTo', today: '2026-12-15' });
    expect(s.lastSeenDate).toBe('2026-12-15');
    expect(s.lastDailyPull).toBe('2026-12-10');
  });
});

// ----- the day a clear began --------------------------------------------------------

describe('the day a clear began', () => {
  const setup = setupOf(1, ['ana', 'bo'], 'ana');

  it('is kept on the result, so the card can name it whatever turns afterwards', () => {
    const first = runClimb(hall([three(giant('ana')), three(giant('bo', 'back'))], 3), setup);
    expect(first.lastResult!.outcome.firstClear).toBe(true);
    expect(first.day).toBe(2);
    expect(first.lastResult!.newDay).toBe(2);
    // A clear that is not the first turns no day and names none.
    const again = runClimb(step(first, { type: 'clearResult' }), setup);
    expect(again.lastResult!.outcome.cleared).toBe(true);
    expect(again.lastResult!.outcome.firstClear).toBe(false);
    expect(again.day).toBe(2);
    expect(again.lastResult!.newDay).toBeUndefined();
    expect(loadGame(saveGame(first))).toEqual(first);
  });
});

// ----- mood from a clear --------------------------------------------------------------

describe('mood from a clear', () => {
  const setup = setupOf(1, ['ana', 'bo'], 'ana');

  it('gives everyone 5 for a first clear with nobody dead and 5 more to the best, and gives nobody anything for a repeat', () => {
    const s0 = hall([giant('ana'), giant('bo', 'back')], 3);
    const first = runClimb(s0, setup);
    expect(first.lastResult!.outcome.firstClear).toBe(true);
    expect(first.ossuary).toHaveLength(0);
    const best = first.lastResult!.outcome.mvp!;
    for (const h of first.roster) expect(h.morale - hero(s0, h.id).morale, h.id).toBe(5 + (h.id === best ? 5 : 0));

    // Kill line: if either bonus were paid on every clear, a floor already cleared would mend mood faster than a day of rest.
    const again = runClimb(step(first, { type: 'clearResult' }), setup);
    expect(again.lastResult!.outcome.firstClear).toBe(false);
    expect(again.lastResult!.outcome.mvp).not.toBeNull();
    for (const h of again.roster) expect(h.morale - hero(first, h.id).morale, h.id).toBe(0);
  });
});

// ----- saves --------------------------------------------------------------------------

describe('a damaged save', () => {
  const sound = () => hall([makeHero('ana', 'front', 3), makeHero('bo', 'back', 3)], 1, { lastSeenDate: '2026-12-05' });

  it('opens as a game: a field that makes no sense gets its starting value', () => {
    const bad = JSON.parse(saveGame(sound()));
    Object.assign(bad.roster[0], { refusing: 'grief', inherited: 'x', morale: 250, skillProgress: [1, 2], skillRanks: 'none', job: 'king', hurt: 'yes', climbed: 1, push: 'hard' });
    bad.roster[1].refusing = [{ why: 'grief', over: 'Cy' }, { why: 'grief', over: 'Dee' }, { why: 'bored' }, null, { why: 'low' }, { why: 'low' }];
    bad.roster[1].inherited = [{ id: 'joss_sure_knot', from: 'Joss' }, { id: 7 }, null, 'x'];
    Object.assign(bad, { reports: 'abc', day: -5, meal: 'soon', lastSeenDate: '2026-12-99', climb: { heroes: [] }, lastResult: 'done' });

    const g = loadGame(JSON.stringify(bad))!;
    expect(g).not.toBeNull();
    expect(hero(g, 'ana')).toMatchObject({ refusing: [], inherited: [], morale: 100, skillProgress: {}, skillRanks: {}, job: 'none', hurt: false, climbed: false, push: false });
    // At most one grief and one low mood, each as the rules read them.
    expect(hero(g, 'bo').refusing).toEqual([{ why: 'grief', over: 'Cy' }, { why: 'low' }]);
    expect(hero(g, 'bo').inherited).toEqual([{ id: 'joss_sure_knot', from: 'Joss' }]);
    expect(g).toMatchObject({ reports: [], day: 1, meal: false, lastSeenDate: null, climb: null, lastResult: null });

    // Kill lines: before the repair, a visit threw on the bad refusal, a binding threw on the bad passive list,
    // and the climb with no heroes shut every action for good.
    const next = play(g, [{ type: 'returnTo', today: '2026-12-05' }, { type: 'returnTo', today: '2026-12-06' }]);
    expect(next.day).toBe(2);
    expect(next.reports).toHaveLength(1);
    expect(() => step({ ...next, highestFloor: 3 }, { type: 'bind', hostId: 'ana', donorIds: ['bo'] })).not.toThrow();
    expect(climbRefusal(next, setupOf(1, ['ana'], 'ana'))).toBeNull();
  });

  it('keeps a real climb, and drops only one that is not a climb', () => {
    const going = step(hall([three(giant('ana')), three(giant('bo', 'back'))], 3), { type: 'enterClimb', setup: setupOf(1, ['ana', 'bo'], 'ana') });
    expect(loadGame(saveGame(going))).toEqual(going);
    for (const broken of [{ heroes: [] }, { setup: {}, heroes: [{}], enemies: [], log: [], scratch: {}, round: 0 }, 'climb', 7, []]) {
      const g = loadGame(JSON.stringify({ ...JSON.parse(saveGame(going)), climb: broken }))!;
      expect(g.climb, JSON.stringify(broken)).toBeNull();
      // With the false climb gone the Hall is open again.
      expect(step(g, { type: 'returnTo', today: '2026-12-05' }).lastSeenDate).toBe('2026-12-05');
    }
  });

  it('leaves a sound save exactly as it was', () => {
    const full: GameState = {
      ...sound(),
      day: 4,
      meal: true,
      reports: [{ day: 4, cause: 'away', lines: [{ kind: 'rested', ids: ['ana'] }], complaint: { id: 'bo', about: 'beds' } }],
      roster: [
        makeHero('ana', 'front', 3, { job: 'training', push: true, hurt: true, refusing: [{ why: 'grief', over: 'Cy' }, { why: 'low' }], morale: 12, skillRanks: { x: 2 }, skillProgress: { x: 1 } }),
        makeHero('bo', 'back', 4, { job: 'cook', inherited: [{ id: 'joss_sure_knot', from: 'Joss' }] }),
      ],
    };
    expect(loadGame(saveGame(full))).toEqual(full);
  });
});

describe('damage deeper in a save', () => {
  const sound = () => hall([makeHero('ana', 'front', 3), makeHero('bo', 'back', 3)], 1, { lastSeenDate: '2026-12-05' });
  const withField = (key: string, value: unknown) => loadGame(JSON.stringify({ ...JSON.parse(saveGame(sound())), [key]: value }))!;

  it('drops a report line the screens could not read, and keeps the rest of the report', () => {
    const g = withField('reports', [
      { day: 2, cause: 'away', lines: [null, { kind: 'rested', ids: 5 }, { kind: 'rested' }, { kind: 'dance' }, { kind: 'idle', ids: ['ana'] }, { kind: 'rankUp', id: 'bo' }], complaint: { id: 7 } },
      { day: 3, cause: 'clear', lines: [{ kind: 'meal' }, { kind: 'trained', id: 'ana', skillId: 'x', progress: 1, need: 2 }], complaint: { id: 'bo', about: 'beds' } },
      'not a report',
    ]);
    // Kill line: a null line used to crash the Hall as it opened, on every reload.
    expect(g.reports).toEqual([
      { day: 2, cause: 'away', lines: [{ kind: 'idle', ids: ['ana'] }], complaint: null },
      { day: 3, cause: 'clear', lines: [{ kind: 'meal' }, { kind: 'trained', id: 'ana', skillId: 'x', progress: 1, need: 2 }], complaint: { id: 'bo', about: 'beds' } },
    ]);
  });

  it('drops a result card that could not be drawn', () => {
    for (const broken of [{ outcome: {} }, { outcome: { checks: 'no', standing: [], xp: {} }, party: [] }, { outcome: { checks: [], standing: [], xp: {} } }, { outcome: { checks: [null], standing: [], xp: {} }, party: [] }]) {
      expect(withField('lastResult', broken).lastResult, JSON.stringify(broken)).toBeNull();
    }
  });

  it('drops a climb that only looks like one', () => {
    const going = step(hall([three(giant('ana')), three(giant('bo', 'back'))], 3), { type: 'enterClimb', setup: setupOf(1, ['ana', 'bo'], 'ana') });
    const real = JSON.parse(saveGame(going));
    const broken: Record<string, unknown>[] = [
      { ...real.climb, heroes: [null] },
      { ...real.climb, heroes: [{}] },
      { ...real.climb, heroes: [{ ...real.climb.heroes[0], id: 'nobody' }] },
      { ...real.climb, setup: { ...real.climb.setup, floor: 99 } },
      { ...real.climb, setup: { ...real.climb.setup, floor: undefined } },
      { ...real.climb, setup: { ...real.climb.setup, slots: ['ana'] } },
      { ...real.climb, enemies: [null] },
      { ...real.climb, done: 'no' },
    ];
    for (const climb of broken) {
      const g = loadGame(JSON.stringify({ ...real, climb }))!;
      // Kill line: a climb with no floor used to load, hold the screen, and throw on the first round.
      expect(g.climb, JSON.stringify(climb).slice(0, 80)).toBeNull();
      expect(() => step(g, { type: 'climbRound' })).not.toThrow();
    }
    expect(loadGame(saveGame(going))).toEqual(going);
  });
});

describe('the mercy rule', () => {
  it('lifts the worn down to the line after a whole day with nobody to lead, and no sooner', () => {
    // One named hero, idle. 21, then 19: she will not go up, and that stands for the day.
    let s = away(hall([makeHero('ana', 'front', 1, { morale: 21 })], 1));
    expect([hero(s, 'ana').morale, hero(s, 'ana').refusing]).toEqual([19, [{ why: 'low' }]]);
    // A day later nobody could lead before and nobody could after: she comes up to 20 and is free.
    s = away(s);
    expect([hero(s, 'ana').morale, hero(s, 'ana').refusing]).toEqual([20, []]);
    expect(s.reports[s.reports.length - 1].lines).toContainEqual({ kind: 'lifted', ids: ['ana'] });
    // Still idle, so the day after she is under the line again. Rest is the way out, not waiting.
    s = away(s);
    expect([hero(s, 'ana').morale, hero(s, 'ana').refusing]).toEqual([18, [{ why: 'low' }]]);
  });

  it('counts someone who was hurt before the day as unable to lead before it', () => {
    // A lone trainee with a trained skill, hurt since yesterday, with no refusal. The strain mends, the day gives no rest,
    // and being left a trainee takes 2: from 21 to 19. Nobody could lead before (hurt) and nobody could after (worn down),
    // so the rule lifts him. Kill line: if a hurt hero counted as fit, he would be left at 19 and refusing.
    const tobin = makeHero('tobin', 'front', 1, { climber: false, job: 'rest', hurt: true, morale: 21, skillRanks: { tobin_set_wedge: 2 } });
    const s = away(hall([tobin], 1, { highestFloor: 2 }));
    expect(hero(s, 'tobin')).toMatchObject({ hurt: false, morale: 20, refusing: [] });
    expect(s.reports[s.reports.length - 1].lines).toContainEqual({ kind: 'lifted', ids: ['tobin'] });
  });

  it('never mends a strain made by that very day, and never mends Stress', () => {
    // A lone grieving hero is pushed at the track. Nobody could lead before the day. On a day he strains, the strain stands.
    let found = false;
    for (let seed = 1; seed < 400 && !found; seed++) {
      const kit = makeHero('kit', 'back', 2, { job: 'training', push: true, skillRanks: { kit_dark_shot: 1 }, refusing: [{ why: 'grief', over: 'Cy' }] });
      const s = away(hall([kit], seed, { highestFloor: 2 }));
      const report = s.reports[s.reports.length - 1];
      if (!report.lines.some((l) => l.kind === 'strained')) continue;
      found = true;
      // Kill line: the rule used to clear the strain at once and the report said "needs a rest" and "recovered" together.
      expect(hero(s, 'kit').hurt).toBe(true);
      expect(report.lines.some((l) => l.kind === 'mended')).toBe(false);
      expect(climbRefusal(s, setupOf(1, ['kit'], 'kit'))).toBe('Kit is hurt and cannot go up today.');
    }
    expect(found).toBe(true);
    // Someone hurt by the day is not someone who can lead. Kit grieves and is pushed at the track, and Bo is worn down.
    // On a day Kit strains, nobody is able, so Bo is lifted. Kill line: if a hurt hero counted as able, Bo would stay under the line.
    let lifted = false;
    for (let seed = 1; seed < 400 && !lifted; seed++) {
      const kit = makeHero('kit', 'back', 2, { job: 'training', push: true, skillRanks: { kit_dark_shot: 1 }, refusing: [{ why: 'grief', over: 'Cy' }] });
      const bo = makeHero('bo', 'back', 1, { job: 'rest', morale: 5, refusing: [{ why: 'low' }] });
      const s = away(hall([kit, bo], seed, { highestFloor: 2 }));
      if (!s.reports[s.reports.length - 1].lines.some((l) => l.kind === 'strained')) continue;
      lifted = true;
      expect(hero(s, 'kit').hurt).toBe(true);
      expect([hero(s, 'bo').morale, hero(s, 'bo').refusing]).toEqual([20, []]);
    }
    expect(lifted).toBe(true);
    // A lone hero at 5 Stress who drifts under the line is lifted like anyone, but stays unable to climb.
    const worn = away(away(hall([makeHero('ana', 'front', 1, { morale: 21, fracture: 5 })], 1)));
    expect(hero(worn, 'ana').fracture).toBe(5);
    expect(hero(worn, 'ana').morale).toBe(20);
  });
});

describe('a free summon date ahead of the clock', () => {
  it('is pulled back to today on any visit, the same date included', () => {
    // The clock jumped while the page stayed open, so only the summon date ran ahead.
    let s = play(hall([wall('ana')], 5, { dormLevel: 4 }), [{ type: 'returnTo', today: '2026-12-05' }, { type: 'dailyPull', today: '2099-01-01' }]);
    expect([s.lastSeenDate, s.lastDailyPull]).toEqual(['2026-12-05', '2099-01-01']);
    // Kill line: a visit on the same date used to change nothing, and the summon stayed locked until 2099.
    s = step(s, { type: 'returnTo', today: '2026-12-05' });
    expect(s.lastDailyPull).toBe('2026-12-05');
    expect(s.day).toBe(1);
    const next = step(step(s, { type: 'returnTo', today: '2026-12-06' }), { type: 'dailyPull', today: '2026-12-06' });
    expect(next.lastDailyPull).toBe('2026-12-06');
    expect(next.roster.length).toBe(s.roster.length + 1);
  });
});

describe('a save from before days', () => {
  it('gives a low mood refusal at once to anyone it holds under the line', () => {
    const old = JSON.parse(saveGame(hall([makeHero('ana', 'front', 1, { morale: 15 }), makeHero('bo', 'back', 1, { morale: LOW_MOOD })], 1)));
    for (const key of ['day', 'lastSeenDate', 'meal', 'reports']) delete old[key];
    for (const h of old.roster) for (const key of ['inherited', 'skillProgress', 'hurt', 'climbed', 'refusing', 'push']) delete h[key];
    const g = loadGame(JSON.stringify(old))!;
    // Kill line: without this, an old save's worn down hero could be sent up until the first day turned.
    expect(hero(g, 'ana').refusing).toEqual([{ why: 'low' }]);
    expect(hero(g, 'bo').refusing).toEqual([]);
    expect(climbRefusal(g, setupOf(1, ['ana'], 'ana'))).toBe('Ana is worn down and will not go up.');
    // The change is made once: a second load leaves it alone.
    expect(loadGame(saveGame(g))).toEqual(g);
  });
});
