// @vitest-environment happy-dom
// The island life screens, driven by pressing what is on the page: the day, jobs, the track, the kitchen,
// the party screen's refusals, the Binding House, and the result card's new lines.

import { afterEach, describe, expect, it } from 'vitest';
import type { ClimbOutcome, GameState, HeroState } from '../src/engine/types';
import { find, open, press, reopen, saved, tick, tidy, wait } from './dom';
import { giant, hall, makeHero, runClimb, setupOf, wall } from './helpers';

afterEach(tidy);

const hero = (id: string) => saved().roster.find((h) => h.id === id)!;
const rester = (id: string, extra: Partial<HeroState> = {}) => makeHero(id, 'back', 1, { job: 'rest', ...extra });
const spare = (): HeroState => ({ ...makeHero('spare-0001', 'front', 1, { named: false, climber: false }), name: 'Odo the carter' });

// ----- the day -------------------------------------------------------------------

describe('the day on screen', () => {
  it('shows the day, and says what turns it', async () => {
    const el = await open(hall([wall('ana')], 1));
    expect(find(el, 'button.day')!.textContent).toContain('Day 1');
    await press(el, 'button.day');
    expect(el.textContent).toContain('A day passes in your Hall when you clear a new floor, or come back on a new date.');
  });

  it('only notes the date on the first visit', async () => {
    await open(hall([wall('ana')], 1));
    expect(saved().day).toBe(1);
    expect(saved().lastSeenDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(saved().reports).toEqual([]);
  });

  it('turns one day when the Master comes back on a later date, and has a report to read', async () => {
    const state: GameState = { ...hall([rester('ana'), makeHero('bo', 'back', 1, { morale: 40 })], 1), lastSeenDate: '2000-01-01' };
    let el = await open(state);
    expect(saved().day).toBe(2);
    expect(hero('ana').morale).toBe(78);
    expect(hero('bo').morale).toBe(38);
    expect(find(el, 'button.day')!.textContent).toContain('Day 2');
    // The short form sits above the map.
    expect(find(el, '.report-strip')!.textContent).toContain('Day 2: 1 idle.');
    await press(el, '.report-strip');
    expect(el.textContent).toContain('Welcome back, Master! Here is your Hall Report for Day 2.');
    expect(el.textContent).toContain('Rested: Ana.');
    expect(el.textContent).toContain('Idle: Bo. Idle heroes lose Mood!');
    // One piece of feedback, from whoever is lowest, and the warden's answer to it.
    expect(el.textContent).toContain('Bo has feedback: nothing to do.');
    expect(el.textContent).toContain('Idle heroes are wasted heroes, Master!');
    await press(el, 'button', 'Done');
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    expect(el.querySelector('.report-strip')).toBeNull();
    expect(saved().reports).toEqual([]);
    // Opening the page again on the same date turns nothing.
    el = await reopen();
    expect(saved().day).toBe(2);
    expect(el.querySelector('.report-strip')).toBeNull();
  });
});

describe('the hall report on screen', () => {
  it('says who is rested up, who will not go up, and what the lowest hero minds when it is a death', async () => {
    const roster = [rester('ana'), rester('cy'), rester('dee', { morale: 30 })];
    const state: GameState = {
      ...hall(roster, 1),
      day: 3,
      reports: [{ day: 3, cause: 'clear', lines: [{ kind: 'mended', ids: ['cy'] }, { kind: 'refusing', ids: ['dee'] }], complaint: { id: 'dee', about: 'death', other: 'Weak' } }],
    };
    const el = await open(state);
    expect(find(el, '.report-strip')!.textContent).toContain('Day 3: 1 taking a break, 1 rested up.');
    await press(el, '.report-strip');
    expect(el.textContent).toContain('Back in the Hall, Master! Day 3.');
    // Kill lines: each of these sentences is one case in reportText or complaintText in src/ui/Island.tsx.
    expect(el.textContent).toContain('Rested up! Cy has recovered.');
    expect(el.textContent).toContain('Taking a break: Dee.');
    expect(el.textContent).toContain('Dee has feedback: misses Weak.');
    // The warden answers a death the only way he knows.
    expect(el.textContent).toContain('They are at rest now! A new Summon will fill that bunk, Master!');
  });
});

// ----- jobs ----------------------------------------------------------------------

describe('jobs on screen', () => {
  it('shows what everyone is doing, and rests the idle in one press', async () => {
    const el = await open(hall([makeHero('ana', 'front'), rester('bo'), spare()], 1));
    await press(el, 'button', 'Roster');
    expect(find(el, '.tile', 'Ana')!.textContent).toContain('Idle');
    expect(find(el, '.tile', 'Bo')!.textContent).toContain('Resting');
    expect(el.textContent).toContain('Idle: 1. Idle heroes lose Mood!');
    await press(el, 'button', 'Rest the idle');
    expect(hero('ana').job).toBe('rest');
    expect(hero('spare-0001').job).toBe('none');
    expect(el.textContent).not.toContain('Idle heroes lose Mood!');
  });

  it('says on the roster who is hurt and who will not go up', async () => {
    const roster = [rester('ana'), rester('cy', { hurt: true }), rester('dee', { morale: 10, refusing: [{ why: 'low' }] })];
    const el = await open(hall(roster, 1));
    await press(el, 'button', 'Roster');
    // Kill lines: without these two words a hero who cannot be sent looks like one who is only resting.
    expect(find(el, '.tile', 'Cy')!.textContent).toContain('Needs a rest!');
    expect(find(el, '.tile', 'Dee')!.textContent).toContain('Taking a break!');
    expect(find(el, '.tile', 'Ana')!.textContent).toContain('Resting');
    expect(find(el, '.tile', 'Cy')!.textContent).not.toContain('Resting');
    expect(find(el, '.tile', 'Dee')!.textContent).not.toContain('Resting');
  });

  it('gives a job from the hero page, and says why one is closed', async () => {
    const el = await open(hall([makeHero('ana', 'front')], 1, { highestFloor: 1 }));
    await press(el, 'button', 'Roster');
    await press(el, '.tile', 'Ana');
    const training = find(el, '.job-row button', 'Training')!;
    expect(training.hasAttribute('disabled')).toBe(true);
    expect(training.getAttribute('title')).toBe('The training track opens after floor 2.');
    expect(find(el, '.job-row button', 'Chef')!.getAttribute('title')).toBe('The dining hall opens after floor 4.');
    expect(el.textContent).toContain('Idle heroes lose 2 Mood on each day they do not climb.');
    await press(el, '.job-row button', 'Rest');
    expect(hero('ana').job).toBe('rest');
    expect(el.textContent).toContain('Resting gives a Climber 8 Mood on each day they do not climb.');
    // Moving down a rank says what it costs before it is pressed.
    expect(find(el, 'button', 'Move to trainees')!.textContent).toContain('minus 10 Mood');
  });

  it('keeps a low star\'s skill off the page until it has shown itself', async () => {
    // Tobin Rudd, Noemi Fallow and Fergus Roe are in the cast.
    const roster = [
      makeHero('tobin', 'front'),
      makeHero('noemi', 'medic', 3, { skillRanks: { noemi_strap_and_stick: 1, noemi_lift_the_weight: 2 }, skillProgress: { noemi_strap_and_stick: 1 } }),
      makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 1, fergus_next_watch: 1, fergus_hold_the_door: 1 }, inherited: [{ id: 'joss_sure_knot', from: 'Joss Callender' }] }),
    ];
    const el = await open(hall(roster, 1));
    await press(el, 'button', 'Roster');
    await press(el, '.tile', 'Tobin');
    expect(el.textContent).toContain('Nothing shown yet.');
    expect(el.textContent).not.toContain('Set Wedge');
    await press(el, 'button', 'Back');
    await press(el, '.tile', 'Noemi');
    expect(find(el, '.skills li', 'Strap and Stick')!.textContent).toContain('Rank 1');
    expect(find(el, '.skills li', 'Strap and Stick')!.textContent).toContain('Training: 1 of 2 points to Rank 2.');
    expect(find(el, '.skills li', 'Lift the Weight')!.textContent).toContain('Rank 2');
    // Every skill the fight uses shows its rank against the cap, with or without a number to grow. None stops short of it.
    expect(find(el, '.skills li', 'Strap and Stick')!.textContent).toContain('Rank 1 of 5');
    expect(find(el, '.skills li', 'Lift the Weight')!.textContent).toContain('Rank 2 of 5');
    expect(find(el, '.skills li', 'Lift the Weight')!.textContent).not.toContain('Max Rank');
    await press(el, 'button', 'Back');
    await press(el, '.tile', 'Fergus');
    // Every skill of the 12 is in the fight now, Hold the Door too. One taken on by binding names whose it was.
    expect(find(el, '.skills li', 'Hold the Door')!.textContent).not.toContain('Not yet in the fight');
    expect(find(el, '.skills li', 'Gate Shove')!.textContent).not.toContain('Not yet in the fight');
    // The app's bright word stands alone in the tag. Whose it was is said in plain words beside it.
    expect(find(el, '.skills li', 'Sure Knot')!.textContent).toContain('Inherited! carried from Joss Callender');
    expect(find(el, '.skills li', 'Next Watch')!.textContent).toContain('Rank 1 of 5');
    for (const name of ['Gate Shove', 'Hold the Door', 'Sure Knot']) expect(find(el, '.skills li', name)!.textContent, name).not.toContain('Max Rank');
  });
});

// ----- the training track and the dining hall --------------------------------------

describe('the track and the kitchen on screen', () => {
  const crew = () => ['ana', 'bo', 'cy', 'dee'].map((id) => makeHero(id, 'front'));

  it('has no button for a place before its floor is cleared', async () => {
    const el = await open(hall(crew(), 1, { highestFloor: 1 }));
    expect(find(el, '.doors button', 'Training')).toBeUndefined();
    expect(find(el, '.doors button', 'Enhancement')).toBeUndefined();
    expect(find(el, '.doors button', 'Dining Hall')).toBeUndefined();
    await press(el, 'button.place', 'Training Ground');
    expect(el.textContent).toContain('Opens after floor 2.');
  });

  it('fills three places at the track and no more', async () => {
    const el = await open(hall(crew(), 1, { highestFloor: 2 }));
    expect(find(el, '.doors button', 'Training')!.textContent).toContain('New');
    await press(el, '.doors button', 'Training');
    expect(find(el, 'h2')!.textContent).toBe('Training Ground');
    expect(saved().flags).toContain('seen.track');
    for (const name of ['Ana', 'Bo', 'Cy']) await press(find(el, '.job-list li', name)!, 'button', 'Train');
    expect(saved().roster.filter((h) => h.job === 'training').map((h) => h.id)).toEqual(['ana', 'bo', 'cy']);
    const fourth = find(find(el, '.job-list li', 'Dee')!, 'button', 'Train')!;
    expect(fourth.hasAttribute('disabled')).toBe(true);
    expect(fourth.getAttribute('title')).toBe('The track has 3 places and all are taken.');
    // Intensive training is a switch on the row.
    await tick(find(el, '.job-list li', 'Ana')!, 'input[type=checkbox]', true);
    expect(hero('ana').push).toBe(true);
    await press(find(el, '.job-list li', 'Bo')!, 'button', 'Stop');
    expect(hero('bo').job).toBe('rest');
    await press(el, 'button', 'Back');
    const door = find(el, '.doors button', 'Training')!;
    expect(door.textContent).toContain('2 of 3');
    expect(door.textContent).not.toContain('New');
  });

  it('names a Chef, who then cannot be sent up', async () => {
    const el = await open(hall(crew(), 1, { highestFloor: 4 }));
    await press(el, '.doors button', 'Dining Hall');
    expect(el.textContent).toContain('No Chef, no meal.');
    await press(find(el, '.job-list li', 'Ana')!, 'button', 'Make Chef');
    expect(hero('ana').job).toBe('cook');
    expect(el.textContent).toContain('No meal yet. The Chef serves when the day turns.');
    await press(el, 'button', 'Back');
    await press(el, '.doors button', 'Rift Gate');
    expect(find(el, '.pickable-roster .tile', 'Ana')).toBeUndefined();
    expect(find(el, '.out-list li', 'Ana')!.textContent).toContain('Ana is the cook. The cook does not climb.');
  });
});

// ----- the party screen ------------------------------------------------------------

describe('the party screen', () => {
  it('says why for low mood too, and says truly when each one is back', async () => {
    const roster = [
      wall('ana'),
      makeHero('bo', 'back', 1, { refusing: [{ why: 'grief', over: 'Cy' }] }),
      makeHero('vi', 'back', 1, { morale: 12, refusing: [{ why: 'low' }] }),
      makeHero('dee', 'back', 1, { hurt: true }),
    ];
    const el = await open(hall(roster, 1));
    await press(el, '.doors button', 'Rift Gate');
    const low = find(el, '.out-list li', 'Vi')!.textContent!;
    expect(low).toContain('Vi is worn down and will not go up.');
    // A day alone does not bring back someone who is still under the line, so the screen must not promise it.
    expect(low).toContain('Mood is under 20. Back on a new day, once Mood is 20 or more.');
    expect(low).not.toContain('Back when a new day comes');
    expect(find(el, '.out-list li', 'Bo')!.textContent).toContain('Back when a new day comes: clear a new floor, or return on a new date.');
    expect(find(el, '.out-list li', 'Dee')!.textContent).toContain('Back when a new day comes: clear a new floor, or return on a new date.');
  });

  it('gives the true cause when nobody named can lead', async () => {
    const refusing = (id: string) => makeHero(id, 'front', 1, { refusing: [{ why: 'grief', over: 'Cy' }] });
    // Every named climber is kept out and there is no trainee. Stress has nothing to do with it.
    let el = await open(hall([refusing('ana'), makeHero('bo', 'back', 1, { hurt: true }), spare()], 1));
    await press(el, '.doors button', 'Rift Gate');
    expect(el.textContent).toContain('No climber can lead. The reasons are below. Spare hands will not go up alone.');
    expect(el.textContent).not.toContain('stress is at 5 of 5');
    expect(el.textContent).not.toContain('Give a trainee a bunk');

    // The same, with a trainee who could take a free bunk.
    el = await open(hall([refusing('ana'), makeHero('tia', 'back', 1, { climber: false })], 1));
    await press(el, '.doors button', 'Rift Gate');
    expect(el.textContent).toContain('No climber can lead. The reasons are below. A trainee given a bunk could lead.');

    // Six bunks, all held by climbers who will not go up: a trainee cannot be given one until a climber gives theirs up.
    const full = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map(refusing);
    el = await open(hall([...full, makeHero('tia', 'back', 1, { climber: false })], 1));
    await press(el, '.doors button', 'Rift Gate');
    expect(el.textContent).toContain('A trainee could lead, but every climber bunk is taken. Move a climber to the trainees to free one.');
    expect(el.textContent).not.toContain('A trainee given a bunk could lead.');
  });

  it('shows who refuses and why, and does not let them be picked', async () => {
    const roster = [wall('ana'), makeHero('bo', 'back', 1, { refusing: [{ why: 'grief', over: 'Cy' }] }), makeHero('dee', 'back', 1, { hurt: true })];
    const el = await open({ ...hall(roster, 1), meal: true });
    await press(el, '.doors button', 'Rift Gate');
    // The heading fits every reason on the list: grief, low mood, a strain, the kitchen and Stress.
    expect(el.textContent).toContain('Staying behind!');
    expect(find(el, '.out-list li', 'Bo')!.textContent).toContain('Bo will not go up. Cy is dead.');
    expect(find(el, '.out-list li', 'Dee')!.textContent).toContain('Dee is hurt and cannot go up today.');
    expect(find(el, '.pickable-roster .tile', 'Bo')).toBeUndefined();
    expect(find(el, '.pickable-roster .tile', 'Dee')).toBeUndefined();
    expect(find(el, '.pickable-roster .tile', 'Ana')).toBeDefined();
    // A meal that is ready is announced before the party goes.
    expect(el.textContent).toContain("Climbers' Meal ready!");
    await press(el, '.pickable-roster .tile', 'Ana');
    await press(el, 'button', 'Send them through');
    expect(saved().meal).toBe(false);
    expect(hero('ana').morale).toBe(75);
  });
});

// ----- the Binding House -----------------------------------------------------------

describe('the Binding House on screen', () => {
  // Kit Crane and Vida Crane are in the cast. Vida is tied to Kit from before the Plinth.
  const house = () => hall([makeHero('host', 'front', 3), makeHero('kit', 'back', 3), makeHero('vida', 'scout', 3, { job: 'rest' }), spare()], 6, { highestFloor: 3 });

  it('is a sealed door until floor 3 is cleared', async () => {
    const el = await open({ ...house(), highestFloor: 2 });
    expect(find(el, '.doors button', 'Enhancement')).toBeUndefined();
    await press(el, 'button.place', 'Enhancement');
    expect(el.textContent).toContain('A dark sealed door. It opens after floor 3.');
  });

  it('does not name a skill nobody has seen, and gives a seen passive its real chance', async () => {
    // Joss Callender is in the cast, born at three stars. His skill and his passive both have a first use line, so both start hidden.
    const withJoss = (extra: Partial<HeroState>) => hall([makeHero('host', 'front', 3), makeHero('joss', 'scout', 3, extra)], 6, { highestFloor: 3 });
    let el = await open(withJoss({}));
    await press(el, '.doors button', 'Enhancement');
    await press(el, '.tile', 'Host');
    await press(el, '.tile', 'Joss');
    // Kill line: without the check in Binding.tsx the House would name Sure Knot here, and be a free look at every hidden skill.
    expect(find(el, '.bind-preview')!.textContent).toContain('Inherit chance from Joss: unknown. Not every skill has been seen.');
    expect(el.textContent).not.toContain('Sure Knot');
    expect(el.textContent).not.toContain('Lifeline');

    el = await open(withJoss({ skillRanks: { joss_lifeline: 1, joss_sure_knot: 1 } }));
    await press(el, '.doors button', 'Enhancement');
    await press(el, '.tile', 'Host');
    await press(el, '.tile', 'Joss');
    expect(find(el, '.bind-preview')!.textContent).toContain('Inherit chance: 25% from Joss: Sure Knot.');
  });

  it('will not take a host who can bear no more, or a fourth donor', async () => {
    const roster = [makeHero('host', 'front'), makeHero('worn', 'front', 1, { fracture: 5 }), makeHero('ada', 'back'), makeHero('ben', 'back'), makeHero('cal', 'back'), makeHero('dot', 'back')];
    const el = await open(hall(roster, 6, { highestFloor: 3 }));
    await press(el, '.doors button', 'Enhancement');
    // Kill line: without the check a worn host could be chosen, and then nothing could be done with them.
    const worn = find(el, '.tile', 'Worn')!;
    expect(worn.hasAttribute('disabled')).toBe(true);
    expect(worn.textContent).toContain('Stress at maximum');
    await press(el, '.tile', 'Host');
    for (const name of ['Ada', 'Ben', 'Cal']) await press(el, '.tile', name);
    expect(el.textContent).toContain('3 chosen.');
    // Kill line: a fourth tile must look closed, not only do nothing.
    expect(find(el, '.tile', 'Dot')!.hasAttribute('disabled')).toBe(true);
    // One of the three can still be let go, and then the fourth opens.
    expect(find(el, '.tile', 'Ada')!.hasAttribute('disabled')).toBe(false);
    await press(el, '.tile', 'Ada');
    expect(find(el, '.tile', 'Dot')!.hasAttribute('disabled')).toBe(false);
  });

  it('shows the real numbers, makes the last press a slow one, and then says plainly what was done', async () => {
    const el = await open(house());
    await press(el, '.doors button', 'Enhancement');
    expect(el.textContent).toContain('Efficient growth, Master!');
    await press(el, '.tile', 'Host');
    // Spare hands are listed before named heroes.
    const page = el.textContent ?? '';
    expect(page.indexOf('Spare hands')).toBeGreaterThan(-1);
    expect(page.indexOf('Spare hands')).toBeLessThan(page.indexOf('Named heroes'));

    await press(el, '.tile', 'Odo the carter');
    // A spare hand is star 1, so it is always halved into a named host, and the warning names no rarity gap.
    // Kill line: the spare hand line under halved in src/ui/Binding.tsx.
    expect(find(el, '.bind-preview')!.textContent).toContain('Host gains 20 EXP! Level 1 to 1.');
    expect(el.textContent).toContain('Spare hand: half EXP.');
    expect(el.textContent).not.toContain('Rarity gap');
    expect(find(el, '.bind-preview')!.textContent).toContain('Stress +1. Now 1 of 5.');
    expect(find(el, '.bind-preview')!.textContent).toContain('Odo the carter: nothing to inherit.');
    await press(el, '.tile', 'Kit');
    // Kit has shown nothing yet, so the House cannot say what he might pass on.
    expect(find(el, '.bind-preview')!.textContent).toContain('Inherit chance from Kit: unknown. Not every skill has been seen.');
    // 20 for the spare hand and 120 for Kit, split between the two.
    expect(find(el, '.bind-preview')!.textContent).toContain('Host gains 70 EXP!');
    expect(find(el, '.bind-preview')!.textContent).toContain('EXP is split among 2 heroes.');

    await press(el, 'button', 'Enhance');
    expect(find(el, 'h2')!.textContent).toBe('Confirm Enhancement?');
    // The last button is asleep for a moment, so two quick taps do nothing.
    expect(find(el, 'button', 'Confirm')!.hasAttribute('disabled')).toBe(true);
    expect(saved().ossuary).toHaveLength(0);
    await press(el, 'button', 'Cancel');
    expect(saved().ossuary).toHaveLength(0);
    await press(el, 'button', 'Enhance');
    await wait(1100);
    await press(el, 'button', 'Confirm');

    expect(el.textContent).toContain('Enhancement complete!');
    expect(el.textContent).toContain('+70 EXP! Host is now Level 1.');
    // Under the app's line, the plain ones.
    expect(el.textContent).toContain('Kit. 3 notches. Bound into Host. Dead.');
    // Kill line: the spare hand branch of the death line in src/ui/Binding.tsx.
    expect(el.textContent).toContain('Odo the carter. Spare hand. Bound into Host. Dead.');
    expect(el.textContent).not.toContain('1 notch');
    // The one who was tied to Kit speaks, and will not go up.
    expect(find(el, '.said')!.textContent).toContain('Vida:');
    expect(saved().ossuary.map((d) => d.id)).toEqual(['spare-0001', 'kit']);
    expect(saved().roster.map((h) => h.id)).toEqual(['host', 'vida']);
    expect(hero('host').fracture).toBe(1);
    expect(hero('vida').refusing).toEqual([{ why: 'grief', over: 'Kit' }]);
    expect(hero('vida').morale).toBe(50);
    await press(el, 'button', 'Back to the Hall');
    expect(el.querySelector('.hall-screen')).not.toBeNull();
  });
});

// ----- the result card --------------------------------------------------------------

describe('the result card', () => {
  it('does not sell a new skill for someone who did not come home, and says the meal was eaten', async () => {
    // Tobin showed Set Wedge up there and died with it. Kit showed Dark Shot and came home.
    const outcome: ClimbOutcome = {
      floor: 2,
      cleared: true,
      retreated: false,
      standing: ['kit'],
      checks: [{ id: 'tobin', saves: [false, false, false], survived: false }],
      mvp: 'kit',
      xp: { kit: 120 },
      grit: 300,
      keystones: 0,
      calledBack: false,
      outOfTime: false,
      shown: [{ heroId: 'tobin', skillId: 'tobin_set_wedge' }, { heroId: 'kit', skillId: 'kit_dark_shot' }],
      revealsFloor: true,
      hiddenFlag: null,
      firstClear: false,
    };
    const party = [{ id: 'tobin', name: 'Tobin', star: 1, named: true }, { id: 'kit', name: 'Kit', star: 2, named: true }];
    const state: GameState = { ...hall([makeHero('kit', 'back', 2, { skillRanks: { kit_dark_shot: 1 } })], 1, { highestFloor: 2 }), lastResult: { outcome, party, scout: false, wardenAside: false, ate: true } };
    const el = await open(state);
    expect(el.textContent).toContain('Floor 2 cleared!');
    expect(el.textContent).toContain('New skill discovered! Kit: Dark Shot.');
    // Kill line: without the filter in the card, a dead hero's skill would be sold as a discovery.
    expect(el.textContent).not.toContain('Set Wedge');
    // Kill line: the meal the party ate is named on the card.
    expect(el.textContent).toContain("Climbers' Meal eaten!");
  });

  it('names a skill that showed itself for the first time, and says a new day has come', async () => {
    // Tobin Rudd is in the cast with a hidden skill. Find a first clear of floor 1 on which he uses it and comes home.
    const roster = () => [makeHero('tobin', 'front'), giant('ana'), giant('cy', 'back'), giant('dee', 'back')];
    let start: GameState | null = null;
    for (let seed = 1; seed < 300 && !start; seed++) {
      const s0 = hall(roster(), seed);
      const told = runClimb(s0, setupOf(1, ['tobin', 'ana', 'cy', 'dee'], 'tobin'));
      const out = told.lastResult!.outcome;
      if (out.firstClear && out.shown.some((s) => s.heroId === 'tobin') && told.roster.some((h) => h.id === 'tobin')) start = s0;
    }
    expect(start).not.toBeNull();
    const el = await open(start!);
    await press(el, '.doors button', 'Rift Gate');
    for (const name of ['Tobin', 'Ana', 'Cy', 'Dee']) await press(el, '.pickable-roster .tile', name);
    await press(el, 'button', 'Send them through');
    await press(el, 'button', 'Skip');
    await press(el, 'button', 'See the result');
    expect(el.textContent).toContain('New skill discovered! Tobin: Set Wedge.');
    expect(el.textContent).toContain('A new day in your Hall: Day 2.');
    expect(hero('tobin').skillRanks).toEqual({ tobin_set_wedge: 1 });
    await press(el, 'button', 'Return to the Hall');
    // The report for the new day is waiting above the map.
    expect(find(el, '.report-strip')!.textContent).toContain('Day 2');
  });
});
