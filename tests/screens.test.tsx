// @vitest-environment happy-dom
// The screens, driven the way a player drives them: by pressing what is on the page.
// Each test starts from a saved game, so the result does not hang on the clock.

import { afterEach, describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { ENEMIES, FLOORS, floorByNumber } from '../src/engine/floors';
import { WARDEN_SAID, firstTalkFlag, newGame, step } from '../src/engine/game';
import type { GameState, HeroState } from '../src/engine/types';
import { FLOOR_WORDS, WARDEN } from '../src/ui/content';
import { STORE, find, open, press, reopen, saved, settled, tidy } from './dom';
import { giant, play } from './helpers';

afterEach(tidy);

describe('the first session', () => {
  it('goes from the title card to the island with eleven people on it', async () => {
    const el = await open(newGame(7));
    await press(el, '.title-screen');
    expect(el.querySelectorAll('.pick')).toHaveLength(3);
    await press(el, '.pick');
    await press(el, '.banner.standard button.primary');
    for (let i = 0; i < 10; i++) {
      expect(find(el, '.reveal-count')!.textContent).toContain(`${i + 1} of 10`);
      await press(el, '.reveal');
    }
    // The warden's offer. Refuse it.
    expect(find(el, '.warden-says')!.textContent).toContain('Efficient tip, Master!');
    await press(el, 'button', 'No');
    expect(find(el, '.toast')!.textContent).toBe(WARDEN.offerRefused);
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    expect(saved().phase).toBe('hall');
    expect(saved().roster).toHaveLength(11);
    expect(el.querySelectorAll('.figure')).toHaveLength(11);
    expect(saved().flags).toContain('session1.refusedBinding');
  });
});

describe('the warden\'s first offer', () => {
  it('kills the best new arrival when it is accepted, and the app calls that an enhancement', async () => {
    const el = await open(play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }]));
    // The save was made after the ten pull, so the page opens straight on the offer.
    expect(find(el, '.warden-says')!.textContent).toContain('Efficient tip, Master!');
    await press(el, 'button', 'Enhance');
    expect(find(el, '.toast')!.textContent).toBe(WARDEN.offerAccepted);
    expect(saved().ossuary).toHaveLength(1);
    expect(saved().ossuary[0].cause).toBe('synthesis');
    expect(saved().roster).toHaveLength(10);
    expect(saved().flags).toContain('session1.acceptedBinding');
  });
});

describe('a climb on the screen', () => {
  it('is still there after the page is closed, at every stage', async () => {
    // Tobin goes alone, so he is made sturdy enough to live through the first round and the fight has a middle.
    const s0 = settled();
    let el = await open({ ...s0, roster: s0.roster.map((h) => (h.id === 'tobin' ? { ...h, stats: { ...h.stats, stamina: 200 } } : h)) });
    await press(el, '.door.open');
    // Tobin was handed over as a climber, so he can be picked. Send him alone.
    await press(el, '.pickable-roster .tile', 'Tobin Rudd');
    await press(el, 'button', 'Send them through');
    expect(el.querySelector('.climb-screen')).not.toBeNull();
    expect(saved().climb!.round).toBe(0);

    // Close the page before a single round. The same fight is waiting.
    el = await reopen();
    expect(el.querySelector('.climb-screen')).not.toBeNull();
    expect(el.querySelector('.hall-screen')).toBeNull();
    await press(el, 'button', 'Show all');
    // Orders are open now, but nobody turns back before the first round.
    expect(find(el, 'button', 'Focus')!.hasAttribute('disabled')).toBe(false);
    expect(find(el, 'button', 'Retreat')!.hasAttribute('disabled')).toBe(true);
    await press(el, 'button', 'Next round');
    expect(saved().climb!.round).toBe(1);
    const afterOne = JSON.stringify(saved().climb);

    // Close it in the middle of the fight.
    el = await reopen();
    expect(el.querySelector('.climb-screen')!.textContent).toContain('It stands exactly where it was left.');
    expect(el.querySelector('.climb-screen')!.textContent).toContain('Round 1');
    expect(JSON.stringify(saved().climb)).toBe(afterOne);
    // After a round has been fought, the way home is open for as long as the fight lasts.
    expect(find(el, 'button', 'Retreat')!.hasAttribute('disabled')).toBe(saved().climb!.done);
    await press(el, 'button', 'Skip');
    expect(saved().climb!.done).toBe(true);
    const ended = JSON.stringify(saved().climb);

    // Close it when the fight is over but the card is not read. Nothing rolls again.
    el = await reopen();
    expect(JSON.stringify(saved().climb)).toBe(ended);
    await press(el, 'button', 'See the result');
    expect(saved().climb).toBeNull();
    const card = saved().lastResult!;
    expect(find(el, 'h2.system')!.textContent).toMatch(/Floor 1 cleared!|Floor 1 failed|Returned early!/);

    // Close it on the card. The card is still the first thing shown.
    el = await reopen();
    expect(saved().lastResult).toEqual(card);
    expect(el.querySelector('.hall-screen')).toBeNull();
    await press(el, 'button', 'Return to the Hall');
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    expect(saved().lastResult).toBeNull();
  });

  it('shows the result card after floor 6, and the gate then offers floor 7', async () => {
    const roster = [giant('ana', 'front'), giant('bo', 'front'), giant('cy', 'back'), giant('dee', 'back'), giant('eli', 'back')];
    const state: GameState = { ...newGame(1), phase: 'hall', dormLevel: 2, roster, everOwned: roster.map((h) => h.id), highestFloor: 5, floorsKnown: [1, 2, 3, 4, 5] };
    const el = await open(state);
    await press(el, '.door.open');
    expect(find(el, 'h2')!.textContent).toContain('Floor 6');
    for (const h of roster) await press(el, '.pickable-roster .tile', h.name);
    await press(el, 'button', 'Send them through');
    await press(el, 'button', 'Skip');
    await press(el, 'button', 'See the result');
    // The card for floor 6 is shown, and floor 7 is the next floor.
    expect(saved().highestFloor).toBe(6);
    expect(find(el, 'h2.system')!.textContent).toBe('Floor 6 cleared!');
    expect(el.textContent).toContain('Best of those who came back:');
    await press(el, 'button', 'Return to the Hall');
    await press(el, '.door.open');
    expect(find(el, 'h2')!.textContent).toContain('Floor 7');
    expect(el.textContent).not.toContain('Floor 7 is not open yet.');
  });

  it('shows the result card after the last floor, and the gate then says more floors arrive and keeps the list', async () => {
    // The climb is finished by hand, so this does not hang on how the last floor is tuned.
    const top = Math.max(...FLOORS.map((f) => f.number));
    const roster = [giant('ana', 'front'), giant('cy', 'back')].map((h) => ({ ...h, star: 3, birthStar: 3 }));
    const state: GameState = { ...newGame(1), phase: 'hall', dormLevel: 2, roster, everOwned: roster.map((h) => h.id), highestFloor: top - 1, floorsKnown: [] };
    const going = step(state, { type: 'enterClimb', setup: { floor: top, slots: ['ana', '', 'cy', '', ''], leader: 'ana', tactic: 'steady', scout: false } });
    const won: GameState = { ...going, climb: { ...going.climb!, round: 6, done: true, cleared: true, ...(floorByNumber(top)!.second ? { stage: 2 as const, stageStart: 3 } : {}) } };
    const el = await open(won);
    await press(el, 'button', 'See the result');
    expect(saved().highestFloor).toBe(top);
    expect(find(el, 'h2.system')!.textContent).toBe(`Floor ${top} cleared!`);
    await press(el, 'button', 'Return to the Hall');
    expect(find(el, '.doors button', 'Rift Gate')!.textContent).toContain(FLOOR_WORDS.doorNone);
    await press(el, '.doors button', 'Rift Gate');
    expect(el.textContent).toContain(FLOOR_WORDS.allBraced);
    expect(el.querySelectorAll('button.floor-row')).toHaveLength(top);
  });

  it('names what waits on a floor in the climbers\' own words, once someone has come back', async () => {
    // The words come from the floor's own data: the count and the plural for more than one, "the" and the singular
    // for one. The kind's key never shows.
    const el = await open({ ...settled(), highestFloor: 3, floorsKnown: [1, 2, 3, 4] });
    await press(el, '.door.open');
    const words = floorByNumber(4)!.enemies.map((g) => (g.count > 1 ? `${g.count} ${ENEMIES[g.kind].plural}` : `the ${ENEMIES[g.kind].singular}`)).join(', ');
    expect(el.textContent).toContain(FLOOR_WORDS.sawHere(words));
    for (const g of floorByNumber(4)!.enemies) if (g.kind !== ENEMIES[g.kind].plural) expect(el.textContent).not.toContain(g.kind);
  });

  it('keeps trainees out of the party until they are given a bunk', async () => {
    const state = settled();
    const trainee = state.roster.find((h) => h.named && !h.climber)!;
    expect(trainee).toBeDefined();
    const el = await open(state);
    await press(el, '.door.open');
    expect(find(el, '.pickable-roster .tile', trainee.name)).toBeUndefined();
    await press(el, '.tile.benched', trainee.name);
    expect(saved().roster.find((h) => h.id === trainee.id)!.climber).toBe(true);
    expect(find(el, '.pickable-roster .tile', trainee.name)).toBeDefined();
  });
});

describe('the Hall', () => {
  it('asks twice before it erases a save, from Saves in the footer', async () => {
    const el = await open(settled());
    expect(find(el, 'button', 'Start a new game')).toBeUndefined();
    await press(el, 'button.saves-door', 'Saves');
    await press(el, '[data-slot="1"] button.danger', 'Erase');
    expect(el.textContent).toContain('Erase Game 1?');
    expect(el.textContent).toContain('This is the game you are playing.');
    expect(saved().roster).toHaveLength(11);
    await press(el, '[data-slot="1"] button', 'No, go back');
    expect(el.textContent).not.toContain('Erase Game 1?');
    expect(saved().roster).toHaveLength(11);
    await press(el, '[data-slot="1"] button.danger', 'Erase');
    await press(el, 'button', 'Erase Game 1 for good');
    expect(el.textContent).toContain('Game 1 was erased. It is empty now.');
    expect(localStorage.getItem(STORE)).toBeNull();
    await press(el, 'button', 'Back');
    expect(el.querySelector('.title-screen')).not.toBeNull();
  });

  it('counts the first talk with a hero once, however many times they are asked', async () => {
    const el = await open(settled());
    await press(el, 'button', 'Roster');
    await press(el, '.tile', 'Tobin Rudd');
    await press(el, 'button', 'Talk');
    for (let i = 0; i < 4; i++) await press(el, '.chips button');
    expect(saved().roster.find((h) => h.id === 'tobin')!.bond).toBe(1);
    expect(saved().flags).toContain(firstTalkFlag('tobin'));
  });

  it('has the warden say his wrong sentence once', async () => {
    // Accepting the first offer is a death the player caused, with no result card to say it on.
    const state = settled(true);
    expect(state.ossuary).toHaveLength(1);
    const el = await open(state);
    await press(el, 'button', 'Warden');
    expect(el.textContent).toContain(WARDEN.wrongOne);
    expect(saved().flags).toContain(WARDEN_SAID);
    await press(el, 'button', 'Back');
    await press(el, 'button', 'Warden');
    expect(el.textContent).not.toContain(WARDEN.wrongOne);
  });

  it('opens the measurers\' hall with the first measurer', async () => {
    const one = [giant('ana', 'front')];
    let el = await open({ ...newGame(1), phase: 'hall', dormLevel: 2, roster: one, everOwned: ['ana'] });
    await press(el, 'button.place', 'Magic Hall');
    expect(el.textContent).toContain('Opens with your first measurer.');
    const two = [...one, giant('zed', 'caster')];
    el = await open({ ...newGame(1), phase: 'hall', dormLevel: 2, roster: two, everOwned: ['ana', 'zed'] });
    await press(el, 'button.place', 'Magic Hall');
    // The hall is built now, and its presses start once floor 5 is cleared.
    expect(el.textContent).toContain('The presses start once Floor 5 is cleared!');
    expect(el.textContent).not.toContain('Make a catalyst');
    el = await open({ ...newGame(1), phase: 'hall', dormLevel: 2, roster: two, everOwned: ['ana', 'zed'], highestFloor: 5 });
    await press(el, 'button.place', 'Magic Hall');
    // From then it makes catalysts, and shows the price and the odds before the press.
    expect(el.textContent).toContain('Catalysts in hand: 0.');
    expect(el.textContent).toContain('Make a catalyst: 1000 Grit');
    expect(el.textContent).toContain('Works 8 times in 10.');
  });

  it('opens a place once its floor is cleared', async () => {
    let el = await open(settled());
    await press(el, 'button.place', 'Craft Row');
    expect(el.textContent).toContain('Opens after floor 6.');
    el = await open({ ...settled(), highestFloor: 6 });
    await press(el, 'button.place', 'Craft Row');
    expect(el.textContent).toContain('Unlocked! Coming soon, Master!');
    expect(el.textContent).not.toContain('Opens after floor 6.');
  });
});

describe('the dormitory screen', () => {
  it('sells a level when the purse allows it, and shows the cost, the effect and the cap', async () => {
    const el = await open({ ...settled(), grit: 1600 });
    await press(el, 'button', 'Roster');
    expect(find(el, 'h2')!.textContent).toBe('Dormitory: 11 of 12 beds');
    expect(find(el, '.upgrade-line')!.textContent).toContain('Level 2 of 15.');
    expect(find(el, '.upgrade-line')!.textContent).toContain('Next level: 16 beds.');
    await press(el, '.upgrade-line button', '1500 Grit');
    expect(saved().dormLevel).toBe(3);
    expect(saved().grit).toBe(100);
    expect(find(el, 'h2')!.textContent).toBe('Dormitory: 11 of 16 beds');
    // The next level costs 2000 and the purse holds 100.
    expect(find(el, '.upgrade-line button', '2000 Grit')!.hasAttribute('disabled')).toBe(true);
  });
});

describe('orders on the screen', () => {
  it('offers only what can be broken as a focus', async () => {
    const roster = [giant('ana', 'front'), giant('cy', 'back')].map((h) => ({ ...h, stats: { ...h.stats, strength: 1, intelligence: 1 } }));
    const state: GameState = { ...newGame(3), phase: 'hall', dormLevel: 2, roster, everOwned: roster.map((h) => h.id), highestFloor: 1, floorsKnown: [1, 2] };
    const el = await open(state);
    await press(el, '.door.open');
    for (const h of roster) await press(el, '.pickable-roster .tile', h.name);
    await press(el, 'button', 'Send them through');
    await press(el, 'button', 'Show all');
    await press(el, 'button', 'Focus');
    const names = [...el.querySelectorAll('.orders .row button.small')].map((b) => b.textContent);
    // Floor 2 holds six Drips and the Slackwater. The Slackwater cannot be broken, so it is not on the list.
    expect(names.filter((n) => n?.startsWith('Drip'))).toHaveLength(6);
    expect(names.some((n) => n?.includes('Slackwater'))).toBe(false);
    expect(saved().climb!.enemies.some((e) => e.key.startsWith('slackwater') && e.alive)).toBe(true);
  });
});

describe('nobody to lead', () => {
  const spare: HeroState = { ...giant('spare-0001', 'front'), named: false, climber: false, name: 'Odo the carter' };

  it('says to summon someone while the cast still has people', async () => {
    const el = await open({ ...newGame(1), phase: 'hall', dormLevel: 2, roster: [spare], fillerCount: 1 });
    await press(el, '.door.open');
    expect(el.textContent).toContain('Only a new named arrival can lead them.');
    expect(find(el, 'button', 'Send them through')!.hasAttribute('disabled')).toBe(true);
  });

  it('says the game cannot go on when everyone named is dead and nobody is left to call', async () => {
    const everyone = CAST.map((h) => h.id);
    const el = await open({ ...newGame(1), phase: 'hall', dormLevel: 2, roster: [spare], fillerCount: 1, everOwned: everyone });
    await press(el, '.door.open');
    expect(el.textContent).toContain('This game cannot go on.');
  });

  it('says so when everyone named is alive but too strained to be sent', async () => {
    const strained: HeroState = { ...giant('ana', 'front'), fracture: 5 };
    const el = await open({ ...newGame(1), phase: 'hall', dormLevel: 2, roster: [spare, strained], fillerCount: 1, everOwned: CAST.map((h) => h.id) });
    await press(el, '.door.open');
    expect(el.textContent).toContain('No climber can lead. The reasons are below. Spare hands will not go up alone.');
    expect(el.textContent).toContain('Ana has sheared and cannot climb.');
    expect(el.textContent).not.toContain('Every named hero is dead');
  });

  it('says to give a trainee a bunk when only trainees are named', async () => {
    const trainee: HeroState = { ...giant('tia', 'back'), climber: false };
    const el = await open({ ...newGame(1), phase: 'hall', dormLevel: 2, roster: [spare, trainee], fillerCount: 1, everOwned: ['tia'] });
    await press(el, '.door.open');
    expect(el.textContent).toContain('No climber is here to lead. A trainee given a bunk could lead.');
  });
});

describe('picking the party', () => {
  it('moves a person through both rows and out again with three taps', async () => {
    const roster = [giant('ana', 'front'), giant('cy', 'back')];
    const state: GameState = { ...newGame(1), phase: 'hall', dormLevel: 2, roster, everOwned: roster.map((h) => h.id) };
    const el = await open(state);
    await press(el, '.door.open');
    const label = (name: string) => find(el, '.pickable-roster .tile', name)!.querySelector('.muted')!.textContent;
    // Each starts in the row their role suits.
    for (const [name, first, second] of [['Cy', 'back row', 'front row'], ['Ana', 'front row', 'back row']]) {
      expect(label(name)).toBe('Climber');
      await press(el, '.pickable-roster .tile', name);
      expect(label(name)).toBe(first);
      await press(el, '.pickable-roster .tile', name);
      expect(label(name)).toBe(second);
      await press(el, '.pickable-roster .tile', name);
      expect(label(name)).toBe('Climber');
    }
    // Nobody is picked, so nobody can be sent.
    expect(find(el, 'button', 'Send them through')!.hasAttribute('disabled')).toBe(true);
  });
});
