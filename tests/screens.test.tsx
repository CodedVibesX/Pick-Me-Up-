// @vitest-environment happy-dom
// The screens, driven the way a player drives them: by pressing what is on the page.
// Each test starts from a saved game, so the result does not hang on the clock.

import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { WARDEN_SAID, firstTalkFlag, loadGame, newGame, saveGame, step } from '../src/engine/game';
import { CAST } from '../src/data/cast';
import { baseStats } from '../src/engine/leveling';
import type { Action, GameState, HeroState, Role } from '../src/engine/types';
import { App } from '../src/ui/App';
import { WARDEN } from '../src/ui/content';

const STORE = 'everyone-holds.autosave';

const play = (state: GameState, actions: Action[]): GameState => actions.reduce((s, a) => step(s, a), state);

/** A game that has finished the first session with the warden's offer refused, or accepted. */
const settled = (accept = false) =>
  play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }, { type: 'answerOffer', accept }]);

function giant(id: string, role: Role): HeroState {
  return {
    id, name: id[0].toUpperCase() + id.slice(1), named: true, birthStar: 1, star: 1, level: 1, xp: 0,
    stats: { ...baseStats(1, role), strength: 90, intelligence: 90, stamina: 200, agility: 30 }, role, morale: 70, bond: 0, fracture: 0, climber: true,
    scars: 0, survivedClimbs: 0, skillRanks: {}, job: 'none', memory: [], sawEditedVision: false,
  };
}

let host: HTMLElement | null = null;

async function open(state: GameState): Promise<HTMLElement> {
  localStorage.setItem(STORE, saveGame(state));
  return reopen();
}

/** Close the page and open it again, the way a reload does. Only the save survives. */
async function reopen(): Promise<HTMLElement> {
  await close();
  const el = document.createElement('div');
  document.body.appendChild(el);
  await act(() => render(<App />, el));
  host = el;
  return el;
}

async function close(): Promise<void> {
  if (!host) return;
  const el = host;
  host = null;
  await act(() => render(null, el));
  el.remove();
}

const saved = (): GameState => loadGame(localStorage.getItem(STORE) ?? '')!;

function find(el: HTMLElement, selector: string, text?: string): HTMLElement | undefined {
  return [...el.querySelectorAll<HTMLElement>(selector)].find((n) => text === undefined || (n.textContent ?? '').includes(text));
}

async function press(el: HTMLElement, selector: string, text?: string): Promise<void> {
  const target = find(el, selector, text);
  if (!target) throw new Error(`Nothing to press: ${selector}${text ? ' with "' + text + '"' : ''}`);
  if ((target as HTMLButtonElement).disabled) throw new Error(`It is disabled: ${selector}${text ? ' with "' + text + '"' : ''}`);
  await act(() => target.click());
}

afterEach(async () => {
  await close();
  localStorage.clear();
});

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
    let el = await open(settled());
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

  it('shows the result card after the last floor that exists', async () => {
    const roster = [giant('ana', 'front'), giant('bo', 'front'), giant('cy', 'back'), giant('dee', 'back'), giant('eli', 'back')];
    const state: GameState = { ...newGame(1), phase: 'hall', dormLevel: 2, roster, everOwned: roster.map((h) => h.id), highestFloor: 5, floorsKnown: [1, 2, 3, 4, 5] };
    const el = await open(state);
    await press(el, '.door.open');
    expect(find(el, 'h2')!.textContent).toContain('Floor 6');
    for (const h of roster) await press(el, '.pickable-roster .tile', h.name);
    await press(el, 'button', 'Send them through');
    await press(el, 'button', 'Skip');
    await press(el, 'button', 'See the result');
    // Floor 7 does not exist. The card for floor 6 must still be shown.
    expect(saved().highestFloor).toBe(6);
    expect(find(el, 'h2.system')!.textContent).toBe('Floor 6 cleared!');
    expect(el.textContent).toContain('Best of those who came back:');
    await press(el, 'button', 'Return to the Hall');
    await press(el, '.door.open');
    expect(el.textContent).toContain('Floor 7 is not open yet.');
  });

  it('names what waits on a floor in the climbers\' own words, once someone has come back', async () => {
    const el = await open({ ...settled(), highestFloor: 3, floorsKnown: [1, 2, 3, 4] });
    await press(el, '.door.open');
    expect(el.textContent).toContain('They saw: 6 Drips, 2 Keel crabs.');
    expect(el.textContent).not.toContain('keelCrabs');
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
  it('asks before it erases a save', async () => {
    const el = await open(settled());
    await press(el, 'button', 'Start a new game');
    expect(el.textContent).toContain('Erase this save?');
    expect(saved().roster).toHaveLength(11);
    await press(el, 'button', 'Keep playing');
    expect(el.textContent).not.toContain('Erase this save?');
    expect(saved().roster).toHaveLength(11);
    await press(el, 'button', 'Start a new game');
    await press(el, 'button', 'Erase and start over');
    expect(el.querySelector('.title-screen')).not.toBeNull();
    expect(saved().phase).toBe('title');
    expect(saved().roster).toHaveLength(0);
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
    expect(el.textContent).toContain('Unlocked! Coming soon, Master!');
  });

  it('opens a place once its floor is cleared', async () => {
    let el = await open(settled());
    await press(el, 'button.place', 'Training Ground');
    expect(el.textContent).toContain('Opens after floor 2.');
    el = await open({ ...settled(), highestFloor: 2 });
    await press(el, 'button.place', 'Training Ground');
    expect(el.textContent).toContain('Unlocked! Coming soon, Master!');
    expect(el.textContent).not.toContain('Opens after floor 2.');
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
    expect(el.textContent).toContain('Nobody named is fit to lead.');
    expect(el.textContent).not.toContain('Every named hero is dead');
  });

  it('says to give a trainee a bunk when only trainees are named', async () => {
    const trainee: HeroState = { ...giant('tia', 'back'), climber: false };
    const el = await open({ ...newGame(1), phase: 'hall', dormLevel: 2, roster: [spare, trainee], fillerCount: 1, everOwned: ['tia'] });
    await press(el, '.door.open');
    expect(el.textContent).toContain('Give a trainee a bunk first.');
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
