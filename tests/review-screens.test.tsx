// @vitest-environment happy-dom
// Screens a second review found wanting by playing: nobody leaves the party screen without a word,
// each "back when" line is true, the card names its own day, and the track counts what it gives.

import { afterEach, describe, expect, it } from 'vitest';
import type { ClimbOutcome, DayReport, GameState, HeroState } from '../src/engine/types';
import { find, open, press, saved, tidy } from './dom';
import { giant, hall, makeHero, wall } from './helpers';

afterEach(tidy);

const rester = (id: string, extra: Partial<HeroState> = {}) => makeHero(id, 'back', 1, { job: 'rest', ...extra });

/** A result a party could have brought home: floor 1 cleared by Ana, nobody hurt. */
const outcomeOf = (extra: Partial<ClimbOutcome> = {}): ClimbOutcome => ({
  floor: 1,
  cleared: true,
  retreated: false,
  standing: ['ana'],
  checks: [],
  mvp: 'ana',
  xp: { ana: 80 },
  grit: 400,
  keystones: 10,
  calledBack: false,
  outOfTime: false,
  shown: [],
  revealsFloor: true,
  hiddenFlag: null,
  firstClear: true,
  ...extra,
});
const partyOf = [{ id: 'ana', name: 'Ana', star: 1, named: true }];

// ----- the party screen ------------------------------------------------------------

describe('a climber at the top of Stress', () => {
  it('is shown with the others who are out, with the plain word for it, and is not offered', async () => {
    const el = await open(hall([wall('ana'), makeHero('worn', 'front', 1, { fracture: 5 })], 1));
    await press(el, '.doors button', 'Rift Gate');
    // Kill line: the list of those kept out used to leave these heroes off, so they vanished without a word.
    const row = find(el, '.out-list li', 'Worn')!.textContent!;
    expect(row).toContain('Worn has sheared and cannot climb.');
    expect(row).toContain('Stress is at 5 of 5. Nothing brings a hero back from that yet.');
    expect(row).not.toContain('Back when a new day comes');
    expect(find(el, '.pickable-roster .tile', 'Worn')).toBeUndefined();
    expect(find(el, '.pickable-roster .tile', 'Ana')).toBeDefined();
  });

  it('says so on the roster and on the hero page, and does not say they may be sent up', async () => {
    const el = await open(hall([wall('ana'), makeHero('worn', 'front', 1, { fracture: 5 }), makeHero('tia', 'back', 1, { fracture: 5, climber: false })], 1));
    await press(el, 'button', 'Roster');
    expect(find(el, '.tile', 'Worn')!.textContent).toContain('Max Stress!');
    await press(el, '.tile', 'Worn');
    expect(el.textContent).toContain('Climber. Has a bunk, but cannot climb at maximum Stress.');
    expect(el.textContent).not.toContain('may be sent through the Rift Gate');
    await press(el, 'button', 'Back');
    await press(el, '.tile', 'Tia');
    expect(el.textContent).toContain('Trainee. Cannot climb at maximum Stress.');
  });
});

describe('a hero who grieves and is worn down as well', () => {
  it('is told both, because a new day ends only the grief', async () => {
    const roster = [wall('ana'), makeHero('bo', 'back', 1, { morale: 12, refusing: [{ why: 'grief', over: 'Cy' }, { why: 'low' }] }), makeHero('dee', 'back', 1, { morale: 12, hurt: true, refusing: [{ why: 'low' }] })];
    const el = await open(hall(roster, 1));
    await press(el, '.doors button', 'Rift Gate');
    const bo = find(el, '.out-list li', 'Bo')!.textContent!;
    expect(bo).toContain('Bo will not go up. Cy is dead. Bo is worn down as well.');
    // Kill line: the line used to follow the grief alone and promise the next day.
    expect(bo).toContain('Mood is under 20 as well. Back on a new day, once Mood is 20 or more. Rest helps.');
    expect(bo).not.toContain('Back when a new day comes');
    // Hurt and worn down: both are said, and rest is not offered, because a day lost to a strain gives none.
    const dee = find(el, '.out-list li', 'Dee')!.textContent!;
    expect(dee).toContain('Dee is worn down and will not go up. Dee is hurt as well.');
    expect(dee).toContain('Mood is under 20. Back on a new day, once Mood is 20 or more. A day lost to a strain gives no rest.');
    expect(dee).not.toContain('Rest helps.');
    await press(el, 'button', 'Back');
    await press(el, 'button', 'Roster');
    await press(el, '.tile', 'Bo');
    expect(el.textContent).toContain('Bo will not go up. Cy is dead. Bo is worn down as well.');
  });
});

describe('nobody leaves the party screen without a word', () => {
  it('lists a trainee at the top of Stress too, and names a trainee as a way out only if one could lead', async () => {
    const grieving = (id: string, extra: Partial<HeroState> = {}) => makeHero(id, 'front', 1, { refusing: [{ why: 'grief', over: 'Cy' }], ...extra });
    // A grieving climber, a grieving trainee and a trainee at 5 Stress. Nobody here can lead, bunk or no bunk.
    let el = await open(hall([grieving('ana'), grieving('tia', { climber: false }), makeHero('una', 'back', 1, { climber: false, fracture: 5 })], 1));
    await press(el, '.doors button', 'Rift Gate');
    // Kill line: the hint used to count every trainee, fit or not.
    expect(el.textContent).not.toContain('A trainee given a bunk could lead.');
    expect(el.textContent).toContain('No climber can lead. The reasons are below. Spare hands will not go up alone.');
    expect(find(el, '.out-list li', 'Una')!.textContent).toContain('Una has sheared and cannot climb.');

    // Only trainees are named, and the one there is hurt.
    el = await open(hall([makeHero('tia', 'back', 1, { climber: false, hurt: true })], 1));
    await press(el, '.doors button', 'Rift Gate');
    expect(el.textContent).toContain('No climber is here to lead. No trainee can lead right now either.');
  });

  it('does not say on the hero page that a kept climber may be sent up', async () => {
    const roster = [wall('ana'), makeHero('bo', 'back', 1, { job: 'rest', hurt: true, refusing: [{ why: 'grief', over: 'Cy' }] }), makeHero('dee', 'back', 1, { job: 'cook' })];
    const el = await open(hall(roster, 1, { highestFloor: 4 }));
    await press(el, 'button', 'Roster');
    await press(el, '.tile', 'Bo');
    expect(el.textContent).toContain('Climber. Has a bunk, but cannot be sent up right now.');
    expect(el.textContent).not.toContain('may be sent through the Rift Gate');
    // A day lost to a strain gives nothing, and the page says so beside the rest line.
    expect(el.textContent).toContain('A day lost to a strain gives no rest and no training.');
    await press(el, 'button', 'Back');
    await press(el, '.tile', 'Dee');
    expect(el.textContent).toContain('Climber. Has a bunk, but the Chef does not climb.');
    await press(el, 'button', 'Back');
    await press(el, '.tile', 'Ana');
    expect(el.textContent).toContain('Climber. Has a bunk and may be sent through the Rift Gate.');
  });
});

describe('a damaged save on screen', () => {
  it('opens as a game, with the lines that could be read', async () => {
    const state = JSON.parse(JSON.stringify(hall([rester('ana')], 1)));
    state.day = 2;
    state.reports = [{ day: 2, cause: 'away', lines: [null, { kind: 'rested', ids: 5 }, { kind: 'rested', ids: ['ana'] }], complaint: null }];
    state.lastResult = { outcome: {} };
    // Kill line: each of these used to throw as the page opened, on every reload.
    const el = await open(state as GameState);
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    await press(el, '.report-strip');
    expect(el.textContent).toContain('Rested: Ana.');
  });
});

describe('a cook who is also kept out', () => {
  it('is told both things: the day, and the kitchen', async () => {
    const roster = [wall('ana'), makeHero('bo', 'back', 1, { job: 'cook', refusing: [{ why: 'grief', over: 'Cy' }] }), makeHero('dee', 'back', 1, { job: 'cook' })];
    const el = await open(hall(roster, 1, { highestFloor: 4 }));
    await press(el, '.doors button', 'Rift Gate');
    const bo = find(el, '.out-list li', 'Bo')!.textContent!;
    expect(bo).toContain('Bo will not go up. Cy is dead.');
    // Kill line: a new day alone does not bring a cook back, so the line must name the kitchen too.
    expect(bo).toContain('Back when a new day comes: clear a new floor, or return on a new date. The Chef does not climb either: change the Chef in the Dining Hall.');
    const dee = find(el, '.out-list li', 'Dee')!.textContent!;
    expect(dee).toContain('Dee is the cook. The cook does not climb.');
    expect(dee).toContain('Change the Chef in the Dining Hall.');
    expect(dee).not.toContain('Back when a new day comes');
  });
});

// ----- the result card ---------------------------------------------------------------

describe('the result card and the day', () => {
  it('names the day its own clear began, not the day it is now', async () => {
    // The clear turned day 2. A return on a later date has since turned day 3.
    const state: GameState = { ...hall([giant('ana')], 1, { highestFloor: 1 }), day: 3, lastResult: { outcome: outcomeOf(), party: partyOf, scout: false, wardenAside: false, ate: false, newDay: 2 } };
    const el = await open(state);
    expect(el.textContent).toContain('Floor 1 cleared!');
    expect(el.textContent).toContain('A new day in your Hall: Day 2.');
    expect(el.textContent).not.toContain('Day 3');
  });

  it('announces no new day for a card from before days existed', async () => {
    // A save from the build before this one, opened on an unread card for a first clear. No day turned for it.
    const state: GameState = { ...hall([giant('ana')], 1, { highestFloor: 1 }), lastResult: { outcome: outcomeOf(), party: partyOf, scout: false, wardenAside: false, ate: false } };
    const el = await open(state);
    expect(el.textContent).toContain('Floor 1 cleared!');
    // Kill line: the card used to read the first clear flag and the live day, and said "Day 1" here.
    expect(el.textContent).not.toContain('A new day in your Hall');
  });

  it('holds back a day that would turn by date until the card is closed', async () => {
    const state: GameState = { ...hall([giant('ana')], 1, { highestFloor: 1, lastSeenDate: '2000-01-01' }), day: 2, lastResult: { outcome: outcomeOf(), party: partyOf, scout: false, wardenAside: false, ate: false, newDay: 2 } };
    const el = await open(state);
    // The card is up. The visit must not turn the day under it.
    expect(saved().day).toBe(2);
    expect(saved().reports).toHaveLength(0);
    await press(el, 'button', 'Return to the Hall');
    // Kill line: without the card in the visit effect's watch list, the day owed for the later date would never turn.
    expect(saved().day).toBe(3);
    expect(find(el, '.report-strip')!.textContent).toContain('Day 3');
  });
});

// ----- the hall report ---------------------------------------------------------------

describe('the mercy rule on screen', () => {
  it('says in the hall report who came back up to the line', async () => {
    // One named hero, worn down since before, with the last visit on an earlier date. Nobody could lead, so the day lifts her.
    const state: GameState = { ...hall([makeHero('ana', 'front', 1, { morale: 10, refusing: [{ why: 'low' }] })], 1), lastSeenDate: '2000-01-01' };
    const el = await open(state);
    expect(saved().roster[0].morale).toBe(20);
    expect(find(el, '.report-strip')!.textContent).toContain('1 feeling better');
    await press(el, '.report-strip');
    // Kill line: without this line the report said only that she sat idle and lost Mood, while her Mood went up.
    expect(el.textContent).toContain('Feeling better! Ana is back at 20 Mood.');
  });
});

describe('unread reports', () => {
  const report = (day: number): DayReport => ({ day, cause: 'away', lines: [{ kind: 'rested', ids: ['ana'] }], complaint: null });

  it('says that only the last five are kept, once five are waiting', async () => {
    const five: GameState = { ...hall([rester('ana')], 1), day: 6, reports: [2, 3, 4, 5, 6].map(report) };
    let el = await open(five);
    await press(el, '.report-strip');
    expect(el.textContent).toContain('Only the last 5 reports are kept.');
    const one: GameState = { ...hall([rester('ana')], 1), day: 2, reports: [report(2)] };
    el = await open(one);
    await press(el, '.report-strip');
    expect(el.textContent).not.toContain('Only the last 5 reports are kept.');
  });
});

// ----- the training track ------------------------------------------------------------

describe('the words at the track', () => {
  it('counts points, not days, and does not call a second look the first day', async () => {
    // Joss Callender and Tobin Rudd are in the cast. Joss has shown nothing yet. Tobin is one point into Set Wedge.
    const roster = [
      makeHero('joss', 'scout', 2, { job: 'training', climber: false }),
      makeHero('tobin', 'front', 1, { job: 'training', push: true, skillRanks: { tobin_set_wedge: 1 }, skillProgress: { tobin_set_wedge: 1 } }),
    ];
    const el = await open(hall(roster, 1, { highestFloor: 2 }));
    await press(el, '.doors button', 'Training');
    expect(el.textContent).toContain('A day of training gives 1 point, or 2 with Intensive.');
    expect(find(el, '.job-list li', 'Joss')!.textContent).toContain('Next: the Training Ground takes a look.');
    // With Intensive on, "1 of 2 days" would be over in less than a day. Points say what is true.
    expect(find(el, '.job-list li', 'Tobin')!.textContent).toContain('Set Wedge, Rank 1: 1 of 2 points to Rank 2.');
    expect(el.textContent).not.toContain('days to Rank');
    expect(el.textContent).toContain('no progress that day or the next');
    expect(el.textContent).toContain('Rank 2 will count toward Promotion, which is not open yet.');
  });
});
