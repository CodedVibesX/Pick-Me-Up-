// @vitest-environment happy-dom
// The new screens read with a player's eyes: the dead ends, what a player is told against what happens, and what
// a player can find.

import { afterEach, describe, expect, it } from 'vitest';
import { HALLMARKS } from '../src/data/hallmarks';
import { loadGame, saveGame, step } from '../src/engine/game';
import { lowInFight } from '../src/engine/mood';
import type { GameState, HeroState } from '../src/engine/types';
import { BUILDING_WORDS } from '../src/ui/Buildings';
import { GIFT_WORDS } from '../src/ui/Gifts';
import { REQUEST_WORDS, reportText } from '../src/ui/Requests';
import { RUN_WORDS } from '../src/ui/StoneRun';
import { TEMPER_WORDS } from '../src/ui/Tempering';
import { find, open, press, saved, settled, tidy } from './dom';

afterEach(tidy);

const TODAY = new Date().toISOString().slice(0, 10);
const text = (el: HTMLElement) => el.textContent ?? '';

/** The settled first session past floor 6, with the date held so no day turns on open. */
function game(extra: Partial<GameState> = {}, change: (h: HeroState) => HeroState = (h) => h): GameState {
  const s = settled(true);
  return {
    ...s,
    highestFloor: 6,
    floorsKnown: [1, 2, 3, 4, 5, 6],
    grit: 5000,
    keystones: 200,
    day: 4,
    lastSeenDate: TODAY,
    lastDailyPull: TODAY,
    roster: s.roster.map(change),
    ...extra,
  };
}

async function heroPage(state: GameState, name: string): Promise<HTMLElement> {
  const el = await open(state);
  await press(el, 'button', 'Roster');
  await press(el, '.roster .tile', name);
  return el;
}

describe('a game with no living caster', () => {
  /** Tobin meets every need but the catalyst. Every caster is gone. */
  function noCaster(): GameState {
    const s = game({ stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 0 }, (h) =>
      h.id === 'tobin' ? { ...h, level: 5, skillRanks: { ...h.skillRanks, tobin_set_wedge: 2 } } : h,
    );
    return { ...s, roster: s.roster.filter((h) => !(h.named && h.role === 'caster')) };
  }

  it('the state is as meant: no caster, Tobin lacks only the catalyst, the house is dark', async () => {
    const s = noCaster();
    expect(s.roster.some((h) => h.named && h.role === 'caster')).toBe(false);
    const el = await open(s);
    await press(el, 'button.place', 'Promotion');
    expect(text(el)).toContain(TEMPER_WORDS.shut);
  });

  // The house cannot light without a catalyst, and with no measurer the hall makes none. The Guild's sure one is sold
  // in both places, so the game can still promote someone.
  it('can buy a sure catalyst in the dark house and in the shut hall, and the house then lights', async () => {
    const s = noCaster();
    let el = await open(s);
    await press(el, 'button.place', 'Magic Hall');
    expect(find(el, 'button', 'Make a catalyst')).toBeUndefined();
    expect(find(el, 'button', 'Keystones')).toBeDefined();
    await press(el, 'button', 'Back');
    await press(el, 'button.place', 'Promotion');
    expect(text(el)).toContain(TEMPER_WORDS.shut);
    const buy = find(el, 'button', 'Keystones') as HTMLButtonElement;
    expect(buy.disabled).toBe(false);
    await press(el, 'button', 'Keystones');
    expect(saved().catalysts).toBe(1);
    expect(saved().keystones).toBe(s.keystones - 60);
    // Tobin now meets every need: the house lights and offers the press.
    el = await open(saved());
    await press(el, 'button.place', 'Promotion');
    expect(find(el, '.temper-hero button', TEMPER_WORDS.promote)).toBeDefined();
  });

  it('the dark house says where stones and catalysts come from', async () => {
    const el = await open(noCaster());
    await press(el, 'button.place', 'Promotion');
    expect(text(el)).toContain(TEMPER_WORDS.fromStones);
    expect(text(el)).toContain(TEMPER_WORDS.fromCatalysts('Magic Hall'));
  });
});

describe('the Low Mood tag', () => {
  // The fight judges mood after the meal. A climber at 35 to 39 with a meal ready fights with full heart, so the
  // picker must not tag them.
  it('on the picker agrees with the fight when a meal is ready', async () => {
    const s0 = game({ meal: true });
    const tobin = s0.roster.find((h) => h.id === 'tobin')!;
    const s = { ...s0, roster: s0.roster.map((h) => (h.id === 'tobin' ? { ...h, morale: 37, climber: true } : h)) };
    expect(lowInFight(s, s.roster.find((h) => h.id === 'tobin')!)).toBe(true);
    const el = await open(s);
    await press(el, '.doors button', 'Rift Gate');
    const tile = find(el, '.pickable-roster .tile', tobin.name)!;
    const tagged = !!tile.querySelector('.mood-tag');
    expect(tagged).toBe(false);
    const others = s.roster.filter((h) => h.named && h.climber && h.id !== 'tobin' && h.role !== 'front').slice(0, 2).map((h) => h.id);
    const after = step(s, { type: 'enterClimb', setup: { floor: 6, slots: ['tobin', '', others[0] ?? '', others[1] ?? '', ''], leader: 'tobin', tactic: 'steady', scout: false } });
    expect(after.climb).toBeTruthy();
    const heartless = after.climb!.log.some((l) => l.text === `${tobin.name} has little heart today.`);
    // The same climb with no meal does say it, so the line is reached.
    const unfed = step({ ...s, meal: false }, { type: 'enterClimb', setup: after.climb!.setup });
    expect(unfed.climb!.log.some((l) => l.text === `${tobin.name} has little heart today.`)).toBe(true);
    expect(heartless).toBe(tagged);
  });
});

describe('the Guild Store tells what a liked gift gives', () => {
  /** Tobin likes iron. A good whetstone is iron. */
  const liked = 'A good whetstone';

  // At a bond of 3 favour stays 0, so a liked gift gives no Bond progress, and the store must not promise it.
  it('promises Bond progress only when the gift can give it', async () => {
    const s = game({}, (h) => (h.id === 'tobin' ? { ...h, bond: 3, favour: 0, morale: 60 } : h));
    const el = await heroPage(s, 'Tobin Rudd');
    await press(el, '.gift-panel button', GIFT_WORDS.open);
    const promised = text(el).includes('Bond progress');
    const row = find(el, '.gift-row', liked)!;
    await press(row, 'button');
    const t = saved().roster.find((h) => h.id === 'tobin')!;
    const gave = t.bond > 3 || t.favour > 0;
    expect(promised).toBe(gave);
  });

  // A hero with no skill the track can raise gets no practice from a liked gift, and the store must not promise it.
  it('promises a point of skill practice only when the gift can give it', async () => {
    const s = game({}, (h) => (h.id === 'tobin' ? { ...h, skillRanks: Object.fromEntries(Object.keys(h.skillRanks).map((k) => [k, 5])), skillProgress: {} } : h));
    const el = await heroPage(s, 'Tobin Rudd');
    await press(el, '.gift-panel button', GIFT_WORDS.open);
    const promised = text(el).includes('skill practice');
    await press(find(el, '.gift-row', liked)!, 'button');
    const before = s.roster.find((h) => h.id === 'tobin')!;
    const t = saved().roster.find((h) => h.id === 'tobin')!;
    const gave = JSON.stringify(t.skillProgress) !== JSON.stringify(before.skillProgress) || JSON.stringify(t.skillRanks) !== JSON.stringify(before.skillRanks);
    expect(promised).toBe(gave);
  });
});

describe('a Promotion card left open', () => {
  /** Tobin was promoted and the card still waits for a pick; the player went back to the Hall. */
  function cardOpen(): GameState {
    const s = game({ temperCard: { id: 'tobin', from: 3, to: 4, rose: 1, offer: ['blow_warning', 'heavy_hand'], first: true, wardenAside: false } }, (h) =>
      h.id === 'tobin' ? { ...h, star: 4, hallmarkOffer: ['blow_warning', 'heavy_hand'] } : h,
    );
    return s;
  }

  // With the card closed away, the Hall says it waits and opens it, and the run door's refusal names it.
  it('the Hall says a Promotion card waits, and the refusal of the run names it', async () => {
    let el = await open(cardOpen());
    const line = el.querySelector<HTMLElement>('.card-waits')!;
    expect(line.textContent).toBe(TEMPER_WORDS.cardWaits('Tobin Rudd'));
    await press(el, '.doors .run-door');
    expect(text(el)).toContain(RUN_WORDS.cardOpen('Tobin Rudd'));
    expect(text(el)).not.toContain(RUN_WORDS.refused.busy);
    el = await open(cardOpen());
    await press(el, '.card-waits');
    expect(el.querySelector('.temper-card')).not.toBeNull();
    expect(find(el, '.hallmark-choice button')).toBeDefined();
  });

  it('after a pick, the card names the hallmark that was picked', async () => {
    const el = await open(cardOpen());
    await press(el, '.card-waits');
    expect(el.querySelector('.temper-picked')).toBeNull();
    await press(el, '.hallmark-choice button');
    const tobin = saved().roster.find((h) => h.id === 'tobin')!;
    const picked = HALLMARKS.find((d) => tobin.hallmarks.includes(d.id) && ['blow_warning', 'heavy_hand'].includes(d.id))!;
    expect(el.querySelector('.temper-picked')!.textContent).toContain(TEMPER_WORDS.picked(picked.name));
  });

  it('there is no line in the Hall with no card open', async () => {
    const el = await open(game());
    expect(el.querySelector('.card-waits')).toBeNull();
  });
});

describe('the hero page of a hero hurt on a run', () => {
  it('says how long once, and names a hurt as a hurt', async () => {
    const s = game({}, (h) => (h.id === 'tobin' ? { ...h, hurt: true, hurtUntil: 6 } : h));
    const el = await heroPage({ ...s, highestFloor: 8, floorsKnown: [1, 2, 3, 4, 5, 6, 7, 8] }, 'Tobin Rudd');
    const t = text(el);
    // Day 4 and day 5 are lost: two days, today among them, said in one line only.
    expect(t).toContain(BUILDING_WORDS.hurtFor('Tobin Rudd', 2));
    expect(t.match(/2 days/g)).toHaveLength(1);
    expect(t).toContain(BUILDING_WORDS.lostToHurt);
    expect(t).not.toContain(BUILDING_WORDS.lostToStrain);
  });

  it('a strain from the track is still called a strain', async () => {
    const s = game({}, (h) => (h.id === 'tobin' ? { ...h, hurt: true, hurtUntil: 0 } : h));
    const el = await heroPage(s, 'Tobin Rudd');
    expect(text(el)).toContain(BUILDING_WORDS.hurtNext('Tobin Rudd'));
    expect(text(el)).toContain(BUILDING_WORDS.lostToStrain);
  });
});

describe('a Promise of company', () => {
  /** Tobin was promised a climb beside Fergus. Both are fit climbers. */
  const promised = (): GameState => game({ request: { id: 'tobin', kind: 'company', what: 'fergus', since: 4, promised: true } });

  it('the party picker names the Promise before the party is sent', async () => {
    const el = await open(promised());
    await press(el, '.doors button', 'Rift Gate');
    expect(el.querySelector('.picker-promise')!.textContent).toContain(REQUEST_WORDS.promiseCompany('Tobin Rudd', 'Fergus Roe'));
    // With no promise open, no line.
    const plain = await open(game());
    await press(plain, '.doors button', 'Rift Gate');
    expect(plain.querySelector('.picker-promise')).toBeNull();
  });

  it('a Promise broken by a climb is said on the result card', async () => {
    let s = promised();
    s = step(s, { type: 'enterClimb', setup: { floor: 1, slots: ['tobin', '', '', '', ''], leader: 'tobin', tactic: 'steady', scout: false } });
    expect(s.request).toBeNull();
    const tobin = s.roster.find((h) => h.id === 'tobin')!;
    expect(tobin.memory.at(-1)).toContain('did not happen');
    s = step(s, { type: 'climbRound' });
    s = step(s, { type: 'climbRound', order: { type: 'retreat' } });
    s = step(s, { type: 'climbConclude' });
    expect(s.lastResult!.promise).toEqual({ id: 'tobin', outcome: 'broken' });
    const el = await open(s);
    expect(el.querySelector('.result-promise')!.textContent).toBe(REQUEST_WORDS.promiseBroken('Tobin Rudd', 15));
    // The card survives a save and a load.
    expect(loadGame(saveGame(s))).toEqual(s);
  });

  it('a Promise kept by a climb is said on the result card', async () => {
    let s = promised();
    const slots: [string, string, string, string, string] = ['tobin', 'fergus', '', '', ''];
    s = step(s, { type: 'enterClimb', setup: { floor: 1, slots, leader: 'tobin', tactic: 'steady', scout: false } });
    s = step(s, { type: 'climbRound' });
    s = step(s, { type: 'climbRound', order: { type: 'retreat' } });
    s = step(s, { type: 'climbConclude' });
    const el = await open(s);
    expect(el.querySelector('.result-promise')!.textContent).toBe(REQUEST_WORDS.promiseKept('Tobin Rudd', 8));
  });

  it('a climb that settles no promise says nothing of one', async () => {
    let s = game();
    s = step(s, { type: 'enterClimb', setup: { floor: 1, slots: ['tobin', '', '', '', ''], leader: 'tobin', tactic: 'steady', scout: false } });
    s = step(s, { type: 'climbRound' });
    s = step(s, { type: 'climbRound', order: { type: 'retreat' } });
    s = step(s, { type: 'climbConclude' });
    expect(s.lastResult!.promise).toBeUndefined();
    const el = await open(s);
    expect(el.querySelector('.result-promise')).toBeNull();
  });

  it('a Promise settled by a day turn is said in the next hall report', async () => {
    const s0 = game({ request: { id: 'tobin', kind: 'rest', since: 4, promised: true, was: 'training' } }, (h) => (h.id === 'tobin' ? { ...h, job: 'rest' as const } : h));
    const s = step(s0, { type: 'returnTo', today: '2099-01-01' });
    const lines = s.reports.at(-1)!.lines;
    expect(lines).toContainEqual({ kind: 'promise', id: 'tobin', outcome: 'kept' });
    expect(reportText(s, { kind: 'promise', id: 'tobin', outcome: 'kept' })).toBe(REQUEST_WORDS.promiseKept('Tobin Rudd', 8));
    expect(loadGame(saveGame(s))).toEqual(s);
  });
});

describe('a day off granted on a Request', () => {
  // The card says the hero rests until the day turns: after it, the hero goes back to the track.
  it('ends with the day: the hero goes back to the job they had', () => {
    const s0 = game({ request: { id: 'tobin', kind: 'rest', since: 4, promised: false } }, (h) => (h.id === 'tobin' ? { ...h, job: 'training' as const, morale: 45 } : h));
    let s = step(s0, { type: 'answerRequest', yes: true });
    expect(s.roster.find((h) => h.id === 'tobin')!.job).toBe('rest');
    s = step(s, { type: 'returnTo', today: '2099-01-01' });
    expect(s.request).toBeNull();
    expect(s.roster.find((h) => h.id === 'tobin')!.job).toBe('training');
  });

  it('a day off broken by a climb also gives the job back', () => {
    const s0 = game({ request: { id: 'tobin', kind: 'rest', since: 4, promised: false } }, (h) => (h.id === 'tobin' ? { ...h, job: 'none' as const, morale: 45 } : h));
    let s = step(s0, { type: 'answerRequest', yes: true });
    expect(s.request!.was).toBe('none');
    s = step(s, { type: 'enterClimb', setup: { floor: 1, slots: ['tobin', '', '', '', ''], leader: 'tobin', tactic: 'steady', scout: false } });
    expect(s.request).toBeNull();
    expect(s.roster.find((h) => h.id === 'tobin')!.job).toBe('none');
  });

  it('a job the player changed by hand during the day off is left alone', () => {
    const s0 = game({ request: { id: 'tobin', kind: 'rest', since: 4, promised: false } }, (h) => (h.id === 'tobin' ? { ...h, job: 'training' as const, morale: 45 } : h));
    let s = step(s0, { type: 'answerRequest', yes: true });
    s = step(s, { type: 'setJob', id: 'tobin', job: 'none' });
    s = step(s, { type: 'returnTo', today: '2099-01-01' });
    expect(s.roster.find((h) => h.id === 'tobin')!.job).toBe('none');
  });

  it('a request that keeps the job loads back the same, and one with a job no rule knows is dropped', () => {
    const s0 = game({ request: { id: 'tobin', kind: 'rest', since: 4, promised: false } }, (h) => (h.id === 'tobin' ? { ...h, job: 'training' as const, morale: 45 } : h));
    const s = step(s0, { type: 'answerRequest', yes: true });
    expect(loadGame(saveGame(s))).toEqual(s);
    const bad = { ...s, request: { ...s.request!, was: 'juggling' } } as unknown as GameState;
    expect(loadGame(saveGame(bad))!.request).toBeNull();
  });
});

describe('the sure catalyst in the lit house', () => {
  // When the Keystones are short the button is off, and the words say why, as every other buy does.
  it('says why it cannot be bought', async () => {
    const s = game({ stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 1, keystones: 10 }, (h) =>
      h.id === 'tobin' ? { ...h, level: 5, skillRanks: { ...h.skillRanks, tobin_set_wedge: 2 } } : h,
    );
    const el = await open(s);
    await press(el, 'button.place', 'Promotion');
    const buy = find(el, 'button', 'Buy a sure Catalyst') as HTMLButtonElement;
    expect(buy.disabled).toBe(true);
    expect(text(el)).toMatch(/Not enough Keystones/);
  });
});
