// @vitest-environment happy-dom
// The screens of gifts and mood: the Guild Store on the hero page, the fill of the Bond meter, the Low Mood tag on
// the hero page and the party picker, and the line of the hall report. Drawn and pressed the way a player does.

import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { dashLines } from '../scripts/guard.mjs';
import { GIFTS } from '../src/data/gifts';
import { STORE_FLOOR } from '../src/engine/gifts';
import { blankHero } from '../src/engine/hero';
import type { GameState, HeroState } from '../src/engine/types';
import { GIFT_WORDS, bondFill, reportText } from '../src/ui/Gifts';
import { reportText as islandReport } from '../src/ui/Island';
import { find, open, press, saved, settled, tidy } from './dom';

afterEach(tidy);

/** The settled first session with the store open, money to spend, and Tobin changed as asked. */
function game(tobin: Partial<HeroState> = {}, extra: Partial<GameState> = {}): GameState {
  const s = settled(true);
  return {
    ...s,
    highestFloor: 6,
    floorsKnown: [1, 2, 3, 4, 5, 6],
    grit: 5000,
    keystones: 100,
    day: 4,
    roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, morale: 60, ...tobin } : h)),
    ...extra,
  };
}

const tobinOf = (s: GameState) => s.roster.find((h) => h.id === 'tobin')!;

async function heroPage(state: GameState, name = 'Tobin Rudd'): Promise<HTMLElement> {
  const el = await open(state);
  await press(el, 'button', 'Roster');
  await press(el, '.roster .tile', name);
  return el;
}

async function storeOf(state: GameState): Promise<HTMLElement> {
  const el = await heroPage(state);
  await press(el, '.gift-panel button', GIFT_WORDS.open);
  return el;
}

const panelText = (el: HTMLElement) => el.querySelector('.gift-panel')?.textContent ?? '';
const giveButton = (el: HTMLElement, thing: string) => find(el, '.gift-row', thing)!.querySelector('button')!;
const tap = (button: HTMLButtonElement) => act(() => button.click());

describe('the Guild Store on the hero page', () => {
  it('is not there before floor 5 is cleared', async () => {
    const el = await heroPage(game({}, { highestFloor: STORE_FLOOR - 1 }));
    expect(el.querySelector('.gift-panel')).toBeNull();
    expect(el.textContent).not.toContain(GIFT_WORDS.open);
  });

  it('opens inside the page with every thing, by kind, with its price, the odds and the wallet', async () => {
    const el = await storeOf(game());
    const text = panelText(el);
    expect(el.querySelectorAll('.gift-row')).toHaveLength(14);
    for (const g of GIFTS) expect(text).toContain(g.name);
    expect(giveButton(el, 'A good whetstone').textContent).toBe('Give for 800 Grit');
    expect(giveButton(el, 'A tonic').textContent).toBe('Give for 25 Keystones');
    expect(giveButton(el, 'Coarse salt').textContent).toBe('Give for 300 Grit');
    expect(text).toContain('You have 5000 Grit and 100 Keystones.');
    expect(text).toContain('+3 Mood');
    expect(text).toContain('a gift they mind costs 5 Mood');
    expect(text).toContain('1 for 300 Grit, 2 for 800 Grit, 3 for 25 Keystones');
    // The app pushes its two first, with a bright line.
    const rows = [...el.querySelectorAll('.gift-row .gift-name')].map((n) => n.textContent);
    expect(rows.slice(0, 2)).toEqual(['A purse of Grit', 'A guild commendation']);
    expect(el.querySelector('.gift-kind.pushed')!.textContent).toContain(GIFT_WORDS.pushed);
    // Nothing has been tried, so nothing is marked.
    expect(el.querySelectorAll('.gift-mark')).toHaveLength(0);
    await press(el, '.gift-panel button', GIFT_WORDS.close);
    expect(el.querySelectorAll('.gift-row')).toHaveLength(0);
  });

  it('a liked gift: one press gives, the line says how it was taken, and today\'s gift is spent', async () => {
    const el = await storeOf(game());
    await press(el, '.gift-row button', 'Give for 800 Grit');
    // The first 800 Grit button is the socks: Tobin likes cloth.
    const after = saved();
    expect(tobinOf(after).giftsKnown).toEqual(['cloth']);
    expect(after.grit).toBe(4200);
    expect(tobinOf(after).morale).toBe(63);
    expect(panelText(el)).toContain('Tobin Rudd is glad of it.');
    expect(panelText(el)).toContain("Tobin Rudd has had today's gift. Another one tomorrow!");
    expect(giveButton(el, 'Coarse salt').disabled).toBe(true);
    expect(el.querySelector('.gift-panel')!.textContent).toContain('You have 4200 Grit');
  });

  it('a thing not cared for, and a minded thing, each with its own line', async () => {
    let el = await storeOf(game());
    await tap(giveButton(el, 'Coarse salt'));
    expect(panelText(el)).toContain('Tobin Rudd takes it and says nothing.');
    el = await storeOf(game());
    await tap(giveButton(el, 'A box of white chalk'));
    expect(panelText(el)).toContain('Tobin Rudd would rather you had not.');
    expect(tobinOf(saved()).morale).toBe(55);
  });

  it('known kinds: liked first and marked, minded marked, untried with no mark', async () => {
    const el = await storeOf(game({ giftsKnown: ['paper', 'iron', 'salt_tea'] }));
    const kinds = [...el.querySelectorAll('.gift-kind h4')].map((h) => h.textContent ?? '');
    expect(kinds[0]).toBe('Iron and steel Favourite!');
    expect(kinds.find((k) => k.startsWith('Paper and chalk'))).toBe('Paper and chalk Not a favourite');
    expect(kinds.find((k) => k.startsWith('Salt and tea'))).toBe('Salt and tea Tried');
    expect(kinds.find((k) => k.startsWith('Cloth and warmth'))).toBe('Cloth and warmth');
    // Marks are words, not colour alone.
    expect([...el.querySelectorAll('.gift-mark')].map((m) => m.textContent)).toEqual(['Favourite!', 'Tried', 'Not a favourite']);
  });

  it('a known reaction to the pushed things is marked on their rows', async () => {
    const el = await storeOf(game({ giftsKnown: ['coin'] }, {}));
    expect(find(el, '.gift-row', 'A purse of Grit')!.textContent).toContain('Tried');
  });

  it('a price that cannot be paid: the button is off and says why', async () => {
    const el = await storeOf(game({}, { grit: 500, keystones: 10 }));
    expect(giveButton(el, 'A good whetstone').disabled).toBe(true);
    expect(giveButton(el, 'A tonic').disabled).toBe(true);
    expect(giveButton(el, 'Coarse salt').disabled).toBe(false);
    expect(find(el, '.gift-row', 'A good whetstone')!.textContent).toContain(GIFT_WORDS.short);
    expect(find(el, '.gift-row', 'Coarse salt')!.textContent).not.toContain(GIFT_WORDS.short);
  });

  it('a hero who is refusing: every button is off and the page says so', async () => {
    const el = await storeOf(game({ morale: 10, refusing: [{ why: 'low' }] }));
    expect(panelText(el)).toContain('Tobin Rudd is taking a break and takes no gifts today.');
    expect([...el.querySelectorAll<HTMLButtonElement>('.gift-row button')].every((b) => b.disabled)).toBe(true);
  });

  it('a gift already given today: the page says so', async () => {
    const el = await storeOf(game({ giftDay: 4 }));
    expect(panelText(el)).toContain("Tobin Rudd has had today's gift.");
    expect([...el.querySelectorAll<HTMLButtonElement>('.gift-row button')].every((b) => b.disabled)).toBe(true);
  });

  it('a spare hand has no page and no tag, even at a low mood', async () => {
    const s = game();
    const spare: HeroState = { ...blankHero({ id: 'spare-0099', name: 'Spare hand 99', named: false, star: 1, role: 'front' }), climber: true, morale: 10 };
    const el = await open({ ...s, roster: [...s.roster, spare] });
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', 'Spare hand 99');
    expect(el.querySelector('.hero-facts')).toBeNull();
    expect(el.querySelector('.gift-panel')).toBeNull();
    await press(el, 'button', 'Back');
    await press(el, '.doors button', 'Rift Gate');
    const tile = find(el, '.pickable-roster .tile', 'Spare hand')!;
    expect(tile).toBeTruthy();
    expect(tile.querySelector('.mood-tag')).toBeNull();
  });
});

describe('the Bond meter', () => {
  const bondWidth = (el: HTMLElement) => {
    const meter = [...el.querySelectorAll('.meter')].find((m) => m.textContent?.startsWith('Bond'))!;
    return { width: (meter.querySelector('.fill') as HTMLElement).style.width, num: meter.querySelector('.num')!.textContent };
  };

  it('fills toward the next step with favour, and says only the bond', async () => {
    expect(bondWidth(await heroPage(game({ bond: 1, favour: 0 })))).toEqual({ width: '20%', num: '1 of 5' });
    // 2 of the 5 points toward bond 2: 1.4 of 5.
    expect(bondWidth(await heroPage(game({ bond: 1, favour: 2 })))).toEqual({ width: '28%', num: '1 of 5' });
    expect(bondFill({ bond: 0, favour: 1 } as HeroState)).toBeCloseTo(1 / 15);
    // At 3 and over favour does nothing more.
    expect(bondFill({ bond: 3, favour: 0 } as HeroState)).toBeCloseTo(0.6);
    expect(bondFill({ bond: 5, favour: 0 } as HeroState)).toBe(1);
  });

  it('moves after a liked gift', async () => {
    const el = await storeOf(game({ bond: 0, favour: 0 }));
    expect(bondWidth(el).width).toBe('0%');
    await press(el, '.gift-row button', 'Give for 800 Grit');
    // 2 of 3 toward bond 1.
    expect(bondWidth(el)).toEqual({ width: '13%', num: '0 of 5' });
  });
});

describe('the Low Mood tag', () => {
  it('shows on the hero page under 40 once floor 6 is cleared, with what it means', async () => {
    const el = await heroPage(game({ morale: 39 }));
    const tag = el.querySelector('.hero-facts .mood-tag');
    expect(tag?.textContent).toBe('Low Mood: softer hits, skips Focus orders');
  });

  it('not at 40, and not before floor 6', async () => {
    expect((await heroPage(game({ morale: 40 }))).querySelector('.mood-tag')).toBeNull();
    expect((await heroPage(game({ morale: 30 }, { highestFloor: 5 }))).querySelector('.mood-tag')).toBeNull();
  });

  it('shows on the party picker row, inside the tile, with no button of its own', async () => {
    const el = await open(game({ morale: 30 }));
    await press(el, '.doors button', 'Rift Gate');
    const tile = find(el, '.pickable-roster .tile', 'Tobin Rudd')!;
    expect(tile.querySelector('.mood-tag')?.textContent).toBe('Low Mood: softer hits, skips Focus orders');
    expect(tile.querySelectorAll('.mood-tag button, .mood-tag a, .mood-tag input')).toHaveLength(0);
    // Others at a good mood have no tag.
    const others = [...el.querySelectorAll('.pickable-roster .tile')].filter((t) => !t.textContent?.includes('Tobin Rudd'));
    for (const t of others) {
      const name = t.querySelector('strong')?.textContent ?? '';
      const h = saved().roster.find((x) => x.name === name);
      if (h && h.morale >= 40) expect(t.querySelector('.mood-tag'), name).toBeNull();
    }
  });
});

describe('the words', () => {
  it('the hall report says the store is open, and nothing for other lines', () => {
    const s = game();
    expect(reportText(s, { kind: 'opens', what: 'store' })).toBe(GIFT_WORDS.storeOpens);
    expect(islandReport(s, { kind: 'opens', what: 'store' })).toBe(GIFT_WORDS.storeOpens);
    expect(reportText(s, { kind: 'opens', what: 'run' })).toBe('');
    expect(reportText(s, { kind: 'lit' })).toBe('');
    expect(reportText(s, { kind: 'meal' })).toBe('');
  });

  it('every line has no dash', () => {
    const lines = [
      ...Object.values(GIFT_WORDS.taken).map((f) => f('Tobin Rudd')),
      ...Object.values(GIFT_WORDS.refusal).map((f) => f('Tobin Rudd')),
      GIFT_WORDS.intro('Tobin Rudd'),
      GIFT_WORDS.odds(true, true),
      GIFT_WORDS.odds(true, false),
      GIFT_WORDS.odds(false, true),
      GIFT_WORDS.odds(false, false),
      GIFT_WORDS.bondTiers(1, 2, 3),
    ];
    for (const l of lines) expect(dashLines(l, 'message'), l).toEqual([]);
  });
});
