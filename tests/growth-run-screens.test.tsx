// @vitest-environment happy-dom
// The screens of the stone run, driven the way a player drives them: the door before and after floor 5, picking,
// every chance shown before the press, the choice, the card, the purse in the Hall bar, and the result card line.

import { afterEach, describe, expect, it } from 'vitest';
import { lot } from '../src/engine/lots';
import { runChances, secondChance, standingOf } from '../src/engine/stoneRun';
import type { ClimbReport, GameState } from '../src/engine/types';
import { RUN_WORDS, reportText } from '../src/ui/StoneRun';
import { find, open, press, reopen, saved, settled, tidy } from './dom';

afterEach(tidy);

/** The settled first session with floor 5 cleared, on island day 1: a tide stone day. */
function game(extra: Partial<GameState> = {}): GameState {
  const s = settled();
  return { ...s, highestFloor: 5, floorsKnown: [1, 2, 3, 4, 5], ...extra };
}

const named = (s: GameState) => s.roster.filter((h) => h.named);

/** A salt under which nobody in these places is hurt going out. */
function safeSalt(s: GameState, ids: string[]): number {
  const chances = runChances(s, ids).heroes.map((c) => c.out);
  for (let salt = 1; ; salt++) if (chances.every((c, place) => lot(salt, 'run', s.day, 1, place) * 100 >= c)) return salt;
}

const text = (el: HTMLElement) => el.textContent ?? '';

describe('the Daily Expedition door', () => {
  it('says what it always said before floor 5, and is not a button', async () => {
    const el = await open(game({ highestFloor: 4 }));
    const door = find(el, '.doors .door', 'Daily Expedition')!;
    expect(door.textContent).toContain('locked until floor 5');
    expect(door.tagName).toBe('SPAN');
    expect(find(el, '.doors .run-door')).toBeUndefined();
  });

  it('after floor 5 names today\'s stone and whether today\'s trip is still to do', async () => {
    let el = await open(game());
    const door = find(el, '.doors .run-door')!;
    expect(door.tagName).toBe('BUTTON');
    expect(door.textContent).toBe('Daily Expedition Tide stone today!');
    el = await open(game({ runDay: 1 }));
    expect(find(el, '.doors .run-door')!.textContent).toBe('Daily Expedition Tide stone today, done');
    el = await open(game({ day: 3 }));
    expect(find(el, '.doors .run-door')!.textContent).toContain('Ember stone today');
  });
});

describe('the stone purse in the Hall bar', () => {
  it('is not there before floor 5, and names each count after it', async () => {
    let el = await open(game({ highestFloor: 4, stones: { ember: 2, tide: 0, gale: 1 } }));
    expect(el.querySelector('.stone-purse')).toBeNull();
    el = await open(game({ stones: { ember: 2, tide: 0, gale: 1 } }));
    const purse = el.querySelector('header.bar .stone-purse')!;
    expect(purse.textContent).toBe('Ember 2Tide 0Gale 1');
    expect([...purse.querySelectorAll('.stone-count')].map((n) => n.textContent)).toEqual(['Ember 2', 'Tide 0', 'Gale 1']);
  });
});

describe('picking a party', () => {
  it('lists the named heroes who can go, with level and row, and nobody who cannot', async () => {
    const s0 = game();
    const [a, b, c] = named(s0);
    // B is hurt, C is the cook.
    const s = { ...s0, roster: s0.roster.map((h) => (h.id === b.id ? { ...h, hurt: true } : h.id === c.id ? { ...h, job: 'cook' as const } : h)) };
    const el = await open(s);
    await press(el, '.doors .run-door');
    expect(text(el)).toContain("Today's stone: Tide.");
    const tiles = [...el.querySelectorAll<HTMLElement>('.run-pick .tile')];
    const names = tiles.map((t) => t.querySelector('strong')!.textContent);
    expect(names).toContain(a.name);
    expect(names).not.toContain(b.name);
    expect(names).not.toContain(c.name);
    expect(names).toHaveLength(named(s).length - 2);
    for (const spare of s.roster.filter((h) => !h.named)) expect(names).not.toContain(spare.name);
    const tile = find(el, '.run-pick .tile', a.name)!;
    expect(tile.textContent).toContain(`Level ${a.level}, ${a.climber ? 'Climber' : 'Trainee'}`);
    expect(text(el)).toContain(RUN_WORDS.whoStays);
    // Nothing picked: no chances yet, and Set out cannot be pressed.
    expect(find(el, 'button', 'Set out')!.hasAttribute('disabled')).toBe(true);
    expect(text(el)).not.toContain('Chance to come back hurt');
  });

  it('shows each one\'s chance to come back hurt, and what hurt means, before Set out', async () => {
    const s = game();
    const [a, b] = named(s);
    const el = await open(s);
    await press(el, '.doors .run-door');
    await press(el, '.run-pick .tile', a.name);
    expect(find(el, '.run-pick .tile', a.name)!.getAttribute('aria-pressed')).toBe('true');
    expect(find(el, '.run-pick .tile', a.name)!.textContent).toContain('Picked');
    await press(el, '.run-pick .tile', b.name);
    const chances = runChances(s, [a.id, b.id]).heroes;
    expect(text(el)).toContain(`${a.name}: ${chances[0].out} in 100`);
    expect(text(el)).toContain(`${b.name}: ${chances[1].out} in 100`);
    expect(text(el)).toContain('Hurt means no climbs and no training for two days.');
    expect(find(el, 'button', 'Set out')!.hasAttribute('disabled')).toBe(false);
    // A second tap takes one out.
    await press(el, '.run-pick .tile', b.name);
    expect(text(el)).not.toContain(`${b.name}: `);
  });

  it('takes at most three', async () => {
    const s = game();
    const ids = named(s).slice(0, 4);
    const el = await open(s);
    await press(el, '.doors .run-door');
    for (const h of ids) await press(el, '.run-pick .tile', h.name);
    expect(el.querySelectorAll('.run-pick .tile.chosen')).toHaveLength(3);
    expect(find(el, '.run-pick .tile', ids[3].name)!.getAttribute('aria-pressed')).toBe('false');
  });

  it('says so when today\'s trip is done, with nothing to press but Back', async () => {
    const el = await open(game({ runDay: 1 }));
    await press(el, '.doors .run-door');
    expect(text(el)).toContain("Today's expedition is done! A new one opens when the day turns.");
    expect(find(el, 'button', 'Set out')).toBeUndefined();
    await press(el, 'button', 'Back');
    expect(el.querySelector('.hall-screen')).not.toBeNull();
  });
});

describe('out on a run', () => {
  async function setOut() {
    const s0 = game();
    const [a, b] = named(s0);
    const s = { ...s0, salt: safeSalt(s0, [a.id, b.id]) };
    const el = await open(s);
    await press(el, '.doors .run-door');
    await press(el, '.run-pick .tile', a.name);
    await press(el, '.run-pick .tile', b.name);
    await press(el, 'button', 'Set out');
    return { el, a, b };
  }

  it('shows the log, what is in hand, and both numbers before Keep going or Come home', async () => {
    const { el, a, b } = await setOut();
    const g = saved();
    expect(g.run).toMatchObject({ party: [a.id, b.id], stones: 1, done: false });
    expect(text(el)).toContain(`${a.name} and ${b.name} go out.`);
    expect(text(el)).toContain('They have a tide stone.');
    expect(text(el)).toContain('In hand: 1 Tide stone.');
    const standing = standingOf(g, g.run!);
    expect(text(el)).toContain(`Keep going: ${secondChance(g, standing)} in 100 to find a second stone.`);
    const on = runChances(g, [a.id, b.id]).heroes;
    expect(text(el)).toContain(`${a.name}: ${on[0].on} in 100`);
    expect(text(el)).toContain(`${b.name}: ${on[1].on} in 100`);
    expect(find(el, 'button', 'Keep going')).toBeDefined();
    expect(find(el, 'button', 'Come home')).toBeDefined();
    // The run holds the screen: no Back, and a reload comes back to the same choice.
    expect(find(el, 'button', 'Back')).toBeUndefined();
    const again = await reopen();
    expect(text(again)).toContain('In hand: 1 Tide stone.');
    expect(find(again, 'button', 'Keep going')).toBeDefined();
  });

  it('Come home shows the card with the stone already paid, and Close goes back to the Hall', async () => {
    const { el } = await setOut();
    await press(el, 'button', 'Come home');
    expect(saved().run!.done).toBe(true);
    expect(saved().stones.tide).toBe(1);
    expect(find(el, 'h2')!.textContent).toBe('Expedition complete!');
    expect(text(el)).toContain('Brought home: 1 Tide stone!');
    expect(text(el)).toContain('They come home.');
    await press(el, 'button', 'Close');
    expect(saved().run).toBeNull();
    expect(saved().stones.tide).toBe(1);
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    expect(find(el, '.doors .run-door')!.textContent).toContain('done');
    expect(el.querySelector('.stone-purse')!.textContent).toContain('Tide 1');
  });

  it('Keep going ends on the card', async () => {
    const { el } = await setOut();
    await press(el, 'button', 'Keep going');
    const g = saved();
    expect(g.run).toMatchObject({ part: 2, done: true });
    expect(text(el)).toContain('They keep going.');
    expect(text(el)).toContain(RUN_WORDS.brought(g.run!.stones, 'Tide'));
    expect(g.stones.tide).toBe(g.run!.stones);
  });
});

describe('the card', () => {
  it('names who learned something and who is hurt, and that they are out for two days', async () => {
    const s0 = game();
    const [a, b] = named(s0);
    const s: GameState = {
      ...s0,
      runDay: 1,
      roster: s0.roster.map((h) => (h.id === b.id ? { ...h, hurt: true, hurtUntil: 3 } : h)),
      run: { day: 1, stone: 'tide', party: [a.id, b.id], part: 1, hurt: [b.id], stones: 1, grew: [{ id: a.id, skillId: 'x' }], lines: ['A line.'], done: true },
    };
    const el = await open(s);
    expect(text(el)).toContain(`Skill practice for ${a.name}!`);
    expect(text(el)).toContain(`Hurt: ${b.name}. No climbs and no training for two days.`);
    expect(text(el)).toContain('A line.');
  });

  it('says nothing came home when nobody stayed standing', async () => {
    const s0 = game();
    const [a] = named(s0);
    const el = await open({ ...s0, runDay: 1, run: { day: 1, stone: 'tide', party: [a.id], part: 1, hurt: [a.id], stones: 0, grew: [], lines: [], done: true } });
    expect(text(el)).toContain('Brought home: nothing this time.');
  });
});

describe('the result card and the report', () => {
  function card(stones?: ClimbReport['outcome']['stones']): GameState {
    const s = game({ highestFloor: 6 });
    const [a] = named(s);
    const outcome: ClimbReport['outcome'] = {
      floor: 6, cleared: true, retreated: false, standing: [a.id], checks: [], mvp: a.id, xp: { [a.id]: 10 }, grit: 100, keystones: 0,
      calledBack: false, outOfTime: false, shown: [], revealsFloor: true, hiddenFlag: null, firstClear: true, ...(stones ? { stones } : {}),
    };
    return { ...s, lastResult: { outcome, party: [{ id: a.id, name: a.name, star: a.star, named: true }], scout: false, wardenAside: false, ate: false } };
  }

  it('names the stones a clear paid in one line, and draws nothing without them', async () => {
    let el = await open(card({ ember: 1, tide: 1, gale: 1 }));
    expect(el.querySelector('.stones-line')!.textContent).toBe('+1 Ember stone, +1 Tide stone, +1 Gale stone.');
    el = await open(card());
    expect(el.querySelector('.stones-line')).toBeNull();
    el = await open(card({ ember: 2 }));
    expect(el.querySelector('.stones-line')!.textContent).toBe('+2 Ember stones.');
  });

  it('says the door is open in the hall report, and nothing for a line that is not its own', () => {
    const s = game();
    expect(reportText(s, { kind: 'opens', what: 'run' })).toBe('The Daily Expedition is open! One trip a day, for stones.');
    expect(reportText(s, { kind: 'opens', what: 'store' })).toBe('');
    expect(reportText(s, { kind: 'meal' })).toBe('');
  });
});
