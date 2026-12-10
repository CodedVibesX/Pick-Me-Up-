// @vitest-environment happy-dom
// The screens of the buildings, pressed the way a player presses them: each building before and after it opens,
// every price and chance on screen before the press, and the plain line after it.

import { afterEach, describe, expect, it } from 'vitest';
import { castById } from '../src/data/cast';
import { CATALYST_ODDS } from '../src/engine/buildings';
import { lot } from '../src/engine/lots';
import type { GameState, ReportLine } from '../src/engine/types';
import { BUILDING_WORDS, buildingShut, reportText } from '../src/ui/Buildings';
import { PLACES } from '../src/ui/content';
import { extraReportText } from '../src/ui/reportWords';
import { find, open, press, saved, settled, tidy } from './dom';

afterEach(tidy);

const W = BUILDING_WORDS;

/** The settled first session, moved on to this floor, with money to spend. */
function at(floor: number, extra: Partial<GameState> = {}): GameState {
  return { ...settled(), highestFloor: floor, grit: 50000, keystones: 500, lastDailyPull: '2999-01-01', ...extra };
}

const named = (g: GameState) => g.roster.filter((h) => h.named);
const noCaster = (g: GameState): GameState => ({ ...g, roster: g.roster.filter((h) => h.role !== 'caster') });

/** The same game with these heroes hurt: a strain, or a run hurt that lasts until this island day. */
function hurt(g: GameState, ids: string[], until = 0): GameState {
  return { ...g, roster: g.roster.map((h) => (ids.includes(h.id) ? { ...h, hurt: true, hurtUntil: until } : h)) };
}

function saltWhere(works: boolean): number {
  for (let salt = 1; salt < 1000; salt++) if (lot(salt, 'catalyst', 0) < CATALYST_ODDS === works) return salt;
  throw new Error('no salt');
}

const button = (el: HTMLElement, text: string) => find(el, 'button', text) as HTMLButtonElement | undefined;

describe("the measurers' hall", () => {
  it('keeps its sign while no measurer has come, makes nothing with none, and still sells the sure one', async () => {
    // A game that never had a measurer keeps the old sign.
    const never = noCaster(at(6));
    const fresh = { ...never, everOwned: never.everOwned.filter((id) => castById(id)?.role !== 'caster') };
    let el = await open(fresh);
    await press(el, 'button.place', 'Magic Hall');
    expect(el.textContent).toContain('Opens with your first measurer.');
    expect(button(el, 'Make a catalyst')).toBeUndefined();
    expect(button(el, 'Buy a sure one')!.disabled).toBe(false);
    // A game whose measurers are all gone does not say it opens with the first one.
    el = await open(never);
    await press(el, 'button.place', 'Magic Hall');
    expect(el.textContent).not.toContain('Opens with your first measurer.');
    expect(el.textContent).toContain(W.noMeasurer);
    expect(button(el, 'Make a catalyst')).toBeUndefined();
    await press(el, 'button', 'Buy a sure one');
    expect(saved().catalysts).toBe(never.catalysts + 1);
    expect(el.textContent).toContain(W.bought);
    // Before floor 5 the Guild sells nothing, and the hall says when it will.
    el = await open(noCaster(at(4)));
    await press(el, 'button.place', 'Magic Hall');
    expect(button(el, 'Buy a sure one')).toBeUndefined();
  });

  it('shows the catalysts in hand, the price and the odds before the press, and says when a press did not work', async () => {
    const game = at(6, { salt: saltWhere(false) });
    expect(game.roster.some((h) => h.named && h.role === 'caster')).toBe(true);
    const el = await open(game);
    await press(el, 'button.place', 'Magic Hall');
    expect(el.textContent).toContain('Catalysts in hand: 0.');
    expect(el.textContent).toContain('Make a catalyst: 1000 Grit');
    expect(el.textContent).toContain('Works 8 times in 10. If it does not work, the Grit is spent.');
    expect(el.textContent).not.toContain(W.failed);
    await press(el, 'button', 'Make a catalyst');
    expect(el.textContent).toContain(W.failed);
    expect(el.textContent).toContain('Catalysts in hand: 0.');
    expect([saved().grit, saved().catalysts, saved().presses]).toEqual([49000, 0, 1]);
  });

  it('says when a press worked', async () => {
    const el = await open(at(6, { salt: saltWhere(true) }));
    await press(el, 'button.place', 'Magic Hall');
    await press(el, 'button', 'Make a catalyst');
    expect(el.textContent).toContain(W.worked);
    expect(el.textContent).toContain('Catalysts in hand: 1.');
  });

  it('before floor 5, with a living measurer, says in one line when the presses start and has no button to press', async () => {
    const early = at(4);
    expect(early.roster.some((h) => h.named && h.role === 'caster')).toBe(true);
    let el = await open(early);
    await press(el, 'button.place', 'Magic Hall');
    const hall = el.querySelector('.building')!;
    expect(hall.textContent).toBe(W.pressShut(5));
    expect(W.pressShut(5)).toBe('The presses start once Floor 5 is cleared!');
    expect(hall.querySelectorAll('button').length).toBe(0);
    expect(button(el, 'Make a catalyst')).toBeUndefined();
    expect(button(el, 'Buy a sure one')).toBeUndefined();
    expect(saved().grit).toBe(early.grit);
    // From floor 5 the hall is as it was: the price, the odds and both buttons.
    el = await open(at(5));
    await press(el, 'button.place', 'Magic Hall');
    expect(el.textContent).not.toContain(W.pressShut(5));
    expect(el.textContent).toContain('Make a catalyst: 1000 Grit');
    expect(el.textContent).toContain('Works 8 times in 10. If it does not work, the Grit is spent.');
    expect(button(el, 'Make a catalyst')!.disabled).toBe(false);
    expect(button(el, 'Buy a sure one')!.disabled).toBe(false);
  });

  it('with no measurer and before floor 5 keeps the old sign, not the line about the presses', async () => {
    const never = noCaster(at(4));
    const fresh = { ...never, everOwned: never.everOwned.filter((id) => castById(id)?.role !== 'caster') };
    const el = await open(fresh);
    await press(el, 'button.place', 'Magic Hall');
    expect(el.textContent).toContain('Opens with your first measurer.');
    expect(el.textContent).not.toContain(W.pressShut(5));
  });

  it('sells a sure one for its price from floor 5, and refuses one the purse cannot pay', async () => {
    let el = await open(at(5));
    await press(el, 'button.place', 'Magic Hall');
    expect(el.textContent).toContain(W.sureNote);
    await press(el, 'button', 'Buy a sure one');
    expect(el.textContent).toContain(W.bought);
    expect([saved().keystones, saved().catalysts]).toEqual([440, 1]);
    el = await open(at(5, { keystones: 59, grit: 999 }));
    await press(el, 'button.place', 'Magic Hall');
    expect(button(el, 'Buy a sure one')!.disabled).toBe(true);
    expect(button(el, 'Make a catalyst')!.disabled).toBe(true);
    expect(el.textContent).toContain(W.noKeystones);
    expect(el.textContent).toContain(W.noGrit);
  });
});

describe('the recovery house', () => {
  it('keeps its sign until floor 8', async () => {
    const el = await open(hurt(at(7), [named(at(7))[0].id]));
    await press(el, 'button.place', 'Recovery House');
    expect(el.textContent).toContain('Opens after floor 8.');
    expect(button(el, 'Mend')).toBeUndefined();
  });

  it('lists the hurt with how long they are out and a mend with its price, and says when the mend of the day is spent', async () => {
    const base = at(8);
    const [a, b] = named(base);
    const game = hurt(hurt(base, [a.id]), [b.id], base.day + 2);
    const el = await open(game);
    await press(el, 'button.place', 'Recovery House');
    expect(el.textContent).toContain(W.mendIntro(400));
    const rowOf = (name: string) => [...el.querySelectorAll<HTMLElement>('.mend-list li')].find((li) => li.textContent!.includes(name))!;
    expect(rowOf(a.name).textContent).toContain('Out until the next day.');
    expect(rowOf(b.name).textContent).toContain('Out for 2 days, counting today.');
    expect(rowOf(a.name).textContent).toContain('Mend: 400 Grit');
    expect(el.textContent).not.toContain(W.spent);
    await press(rowOf(a.name), 'button', 'Mend');
    expect(el.textContent).toContain(W.spent);
    expect(el.querySelectorAll('.mend-list li')).toHaveLength(1);
    expect((rowOf(b.name).querySelector('.mend button') as HTMLButtonElement).disabled).toBe(true);
    expect(saved().roster.find((h) => h.id === a.id)!.hurt).toBe(false);
    expect(saved().grit).toBe(49600);
  });

  it('says so when nobody is hurt, and refuses a mend the purse cannot pay', async () => {
    let el = await open(at(8));
    await press(el, 'button.place', 'Recovery House');
    expect(el.textContent).toContain(W.nobodyHurt);
    const g = at(8, { grit: 399 });
    el = await open(hurt(g, [named(g)[0].id]));
    await press(el, 'button.place', 'Recovery House');
    expect(button(el, 'Mend')!.disabled).toBe(true);
    expect(el.textContent).toContain(W.noGrit);
  });
});

describe('the second ring', () => {
  it('keeps its sign until floor 10, then shows what it gives, the price and Buy, then that it stands', async () => {
    let el = await open(at(9));
    await press(el, 'button.place', 'Second Ring');
    expect(el.textContent).toContain('Tier 2. Opens after floor 10, for a price.');
    expect(button(el, 'Buy the Second Ring')).toBeUndefined();
    el = await open(at(10));
    await press(el, 'button.place', 'Second Ring');
    expect(el.textContent).toContain('12 more beds, and buildings can rise past level 3!');
    await press(el, 'button', 'Buy the Second Ring: 12000 Grit');
    expect(el.textContent).toContain('The Second Ring stands!');
    expect(button(el, 'Buy the Second Ring')).toBeUndefined();
    expect([saved().tier, saved().grit]).toEqual([2, 38000]);
  });

  it('refuses a ring the purse cannot pay, and says why', async () => {
    const el = await open(at(10, { grit: 11999 }));
    await press(el, 'button.place', 'Second Ring');
    expect(button(el, 'Buy the Second Ring')!.disabled).toBe(true);
    expect(el.textContent).toContain(W.noGrit);
  });
});

describe('the training ground on the track screen', () => {
  const trained = (level: number, extra: Partial<GameState> = {}) => {
    const g = at(10, extra);
    return { ...g, buildings: { ...g.buildings, training: level } };
  };

  it('shows the level, what the next level gives and its price, and raises it on a press', async () => {
    const el = await open(at(2));
    await press(el, '.doors button', 'Training');
    expect(el.textContent).toContain('Training Ground level 1 of 6. Top rank 5.');
    expect(el.textContent).toContain('Next level: top rank 6. One more place.');
    expect(el.textContent).toContain('Places taken: 0 of 3.');
    expect(el.textContent).toContain('Ranks past 5 open once Floor 6 is cleared. A new level gives its place at once!');
    await press(el, 'button', 'Upgrade: 1500 Grit');
    // Before floor 6 the top rank holds at 5, and the place comes at once.
    expect(el.textContent).toContain('Training Ground level 2 of 6. Top rank 5.');
    expect(el.textContent).toContain('Places taken: 0 of 4.');
    expect(el.textContent).toContain('Upgrade: 3000 Grit');
    expect(saved().buildings.training).toBe(2);
  });

  it('says nothing of a held rank once floor 6 is cleared, and the level gives its top rank', async () => {
    const el = await open({ ...at(6), buildings: { ...at(6).buildings, training: 2 } });
    await press(el, '.doors button', 'Training');
    expect(el.textContent).toContain('Training Ground level 2 of 6. Top rank 6.');
    expect(el.querySelector('.rank-held')).toBeNull();
  });

  it('says when the next level needs the second ring, and when the purse is short', async () => {
    let el = await open(trained(3));
    await press(el, '.doors button', 'Training');
    expect(el.textContent).toContain('Levels above 3 need the Second Ring.');
    expect(button(el, 'Upgrade')!.disabled).toBe(true);
    el = await open(trained(2, { grit: 100 }));
    await press(el, '.doors button', 'Training');
    expect(button(el, 'Upgrade: 3000 Grit')!.disabled).toBe(true);
    expect(el.textContent).toContain(W.noGrit);
  });

  it('asks Keystones for level 6, and says when the top is reached', async () => {
    let el = await open(trained(5, { tier: 2 }));
    await press(el, '.doors button', 'Training');
    expect(el.textContent).toContain('Upgrade: 200 Keystones');
    await press(el, 'button', 'Upgrade: 200 Keystones');
    expect(el.textContent).toContain('Training Ground level 6 of 6. Top rank 10.');
    expect(el.textContent).toContain(W.trainingTop);
    expect(button(el, 'Upgrade')).toBeUndefined();
  });
});

describe('the mend button on the hero page', () => {
  async function heroPage(game: GameState, name: string): Promise<HTMLElement> {
    const el = await open(game);
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', name);
    return el;
  }

  it('is not there before floor 8, nor for a hero who is not hurt', async () => {
    const g = at(7);
    const [a, b] = named(g);
    expect(button(await heroPage(hurt(g, [a.id]), a.name), 'Mend')).toBeUndefined();
    expect(button(await heroPage(hurt(at(8), [a.id]), b.name), 'Mend')).toBeUndefined();
  });

  it('shows the price and how long the hero is out, and mends at once', async () => {
    const g = at(8);
    const [a, b] = named(g);
    const el = await heroPage(hurt(g, [a.id, b.id], g.day + 3), a.name);
    // The count of days is said once on the page, in the hurt line, and the mend row holds only the press.
    expect(el.textContent).toContain(W.hurtFor(a.name, 3));
    expect(el.querySelector('.mend-row')!.textContent).not.toContain('days');
    await press(el, 'button', 'Mend: 400 Grit');
    expect(el.querySelector('.mend-row')).toBeNull();
    expect(saved().roster.find((h) => h.id === a.id)!.hurt).toBe(false);
    const other = await heroPage(saved(), b.name);
    expect(button(other, 'Mend')!.disabled).toBe(true);
    expect(other.querySelector('.mend-row')!.textContent).toContain(W.spent);
  });
});

describe('the island and the hall report', () => {
  const place = (id: string) => PLACES.find((p) => p.id === id)!;

  it('lights each building once it opens', () => {
    expect(buildingShut(noCaster(at(20)), place('magic'))).toBe(true);
    expect(buildingShut(at(0), place('magic'))).toBe(false);
    expect([buildingShut(at(7), place('recovery')), buildingShut(at(8), place('recovery'))]).toEqual([true, false]);
    expect([buildingShut(at(9), place('scaffold')), buildingShut(at(10), place('scaffold'))]).toEqual([true, false]);
  });

  it('draws the lit places without the locked look on the Hall', async () => {
    const el = await open(at(8));
    const look = (label: string) => find(el, 'button.place', label)!.className;
    expect(look('Recovery House')).not.toContain('locked');
    expect(look('Second Ring')).toContain('locked');
  });

  it('says the two report lines in the bright voice, and nothing for a line that is not its own', async () => {
    const g = at(10);
    const recovery: ReportLine = { kind: 'opens', what: 'recovery' };
    const ring: ReportLine = { kind: 'opens', what: 'ring' };
    expect(reportText(g, recovery)).toBe('The Recovery House is open! Mend a hurt hero for 400 Grit.');
    expect(reportText(g, ring)).toBe('The Second Ring is for sale, Master! 12000 Grit.');
    expect(reportText(g, { kind: 'opens', what: 'store' })).toBe('');
    expect(reportText(g, { kind: 'meal' })).toBe('');
    expect(extraReportText(g, recovery)).toBe(reportText(g, recovery));
    const el = await open({ ...g, reports: [{ day: g.day, cause: 'clear', lines: [recovery, ring], complaint: null }] });
    await press(el, '.report-strip');
    expect(el.textContent).toContain('The Recovery House is open!');
    expect(el.textContent).toContain('The Second Ring is for sale, Master!');
  });
});
